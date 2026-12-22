import { OutputParserException } from "@langchain/core/output_parsers";
import { Queue, type Worker } from "bullmq";
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getChatModel } from "../src/ai/models";
import { cleanMonth } from "../src/ai/resume/cleanExtraction";
import { runResumePipeline } from "../src/ai/resume/resumeGraph";
import {
  resumeExtractionSchema,
  type ResumeDraft,
  type ResumeExtraction,
} from "../src/ai/resume/schema";
import { SystemRoleName } from "../src/constant/role";
import { prisma } from "../src/lib/prisma";
import { putObject } from "../src/lib/s3";
import { RESUME_MESSAGES } from "../src/modules/resume/constant/resumeMessages";
import { CandidateService } from "../src/modules/candidate/services/candidate.service";
import { sha256 } from "../src/modules/resume/utils/pdf";
import { queueConnection } from "../src/queue/connection";
import { QUEUE } from "../src/queue/queues";
import { startWorkers } from "../src/queue/startWorkers";
import { makeImageOnlyPdf, makeTextPdf } from "./fixtures/pdf";
import { resetDb, signedInAs, userIdOf, waitForJobState } from "./helpers";

// ---- a fake chat model: tests never call OpenAI ----
vi.mock("../src/ai/models", () => ({ getChatModel: vi.fn(), assertAiConfigured: vi.fn() }));
const llm = vi.fn<(messages: { role: string; content: string }[]) => Promise<ResumeExtraction>>();
vi.mocked(getChatModel).mockReturnValue({
  withStructuredOutput: () => ({ invoke: llm }),
} as unknown as ReturnType<typeof getChatModel>);

// What the "LLM" returns: deliberately messy, like real output.
const extraction: ResumeExtraction = {
  headline: "  Frontend   Engineer ",
  summary: "Builds web apps.",
  location: "Kathmandu",
  yearsOfExperience: 4,
  experienceLevel: "MID",
  skills: [
    { name: "ReactJS", years: 3 },
    { name: "React", years: 4 }, // same skill: merged, max years kept
    { name: "Node.js", years: null },
    { name: "  ", years: 1 }, // dropped
  ],
  experiences: [
    {
      company: "Acme",
      title: "Frontend Engineer",
      location: null,
      startDate: "2021-02",
      endDate: null,
      description: null,
    },
    {
      company: "Old Co",
      title: "Intern",
      location: null,
      startDate: "Jan 2019",
      endDate: "2020-13",
      description: null,
    },
  ],
  educations: [
    {
      institution: "Tribhuvan University",
      degree: "BSc",
      fieldOfStudy: "CS",
      startDate: "2015-08",
      endDate: "2019-06",
      grade: null,
    },
  ],
};

const resumePdf = makeTextPdf([
  "Aarav Kumar - Frontend Engineer",
  "Kathmandu, Nepal",
  "Experience: Acme (Feb 2021 - present): built a React and Node.js hiring app.",
  "Old Co (2019 - 2020): intern, wrote tests and fixed bugs in the web client.",
  "Education: BSc Computer Science, Tribhuvan University, 2015 - 2019.",
]);

// A resume row + its S3 object, without the upload endpoint (which would also enqueue a job).
async function storedResume(file: Buffer, email = "aarav@test.dev") {
  await signedInAs(SystemRoleName.JOB_SEEKER, email).catch(() => undefined); // may already exist
  const candidateId = await CandidateService.getCandidateId(await userIdOf(email));
  const s3Key = `resumes/${candidateId}/${crypto.randomUUID()}.pdf`;
  await putObject(s3Key, file, "application/pdf");
  return prisma.resume.create({
    data: {
      candidateId,
      s3Key,
      fileName: "cv.pdf",
      mimeType: "application/pdf",
      sizeBytes: file.length,
      checksum: sha256(file),
    },
  });
}

const resumeQueue = new Queue(QUEUE.resumeParse, { connection: queueConnection });
let workers: Worker[] = [];

beforeEach(async () => {
  await resetDb();
  llm.mockReset().mockResolvedValue(extraction);
});
afterEach(async () => {
  await Promise.all(workers.map((w) => w.close(true)));
  workers = [];
});
afterAll(() => resumeQueue.close());

describe("resume pipeline (fake LLM)", () => {
  it("turns a text PDF into a clean, normalized draft", async () => {
    const resume = await storedResume(resumePdf);
    await runResumePipeline(resume.id);

    const row = await prisma.resume.findUniqueOrThrow({ where: { id: resume.id } });
    expect(row).toMatchObject({ status: "PROCESSED", attempts: 1, error: null });
    expect(row.rawText).toContain("Aarav Kumar");
    expect(llm.mock.calls[0][0][1].content).toContain("Tribhuvan University"); // the PDF text reached the LLM

    const draft = row.parsedData as unknown as ResumeDraft;
    expect(resumeExtractionSchema.omit({ skills: true }).safeParse(draft).success).toBe(true);
    expect(draft.headline).toBe("Frontend Engineer");
    expect(draft.skills).toEqual([
      { name: "React", slug: "react", years: 4 },
      { name: "Node.js", slug: "nodejs", years: null },
    ]);
    expect(draft.experiences[1]).toMatchObject({ startDate: null, endDate: null }); // bad dates → null
    expect(draft.experiences[0]).toMatchObject({ startDate: "2021-02", endDate: null });

    // skills are added to the shared list (autocomplete), but the profile itself is untouched
    expect(await prisma.skill.count()).toBe(2);
    expect(await prisma.candidateSkill.count()).toBe(0);
    expect(await prisma.notification.findFirst()).toMatchObject({ type: "RESUME_PROCESSED" });
  });

  it("gives invalid LLM output one repair attempt", async () => {
    llm.mockRejectedValueOnce(new OutputParserException("bad json"));
    const resume = await storedResume(resumePdf);
    await runResumePipeline(resume.id);

    expect(llm).toHaveBeenCalledTimes(2);
    expect((await prisma.resume.findUniqueOrThrow({ where: { id: resume.id } })).status).toBe(
      "PROCESSED",
    );
  });

  it("reuses the result for an identical re-upload, without calling the LLM", async () => {
    const first = await storedResume(resumePdf);
    await runResumePipeline(first.id);
    const second = await storedResume(resumePdf);
    await runResumePipeline(second.id);

    expect(llm).toHaveBeenCalledTimes(1);
    const [a, b] = await Promise.all(
      [first.id, second.id].map((id) => prisma.resume.findUniqueOrThrow({ where: { id } })),
    );
    expect(b.status).toBe("PROCESSED");
    expect(b.parsedData).toEqual(a.parsedData);
  });

  it("is safe to run twice (an already processed resume is left alone)", async () => {
    const resume = await storedResume(resumePdf);
    await runResumePipeline(resume.id);
    await runResumePipeline(resume.id);
    expect(llm).toHaveBeenCalledTimes(1);
  });
});

describe("through the worker (BullMQ retries)", () => {
  it("an image-only PDF fails at once, without retries or an LLM call", async () => {
    const resume = await storedResume(makeImageOnlyPdf());
    workers = startWorkers();
    await resumeQueue.add("parse", { resumeId: resume.id }, { jobId: "img", attempts: 3 });

    const job = await waitForJobState(resumeQueue, "img", "failed");
    expect(job.attemptsMade).toBe(1);
    expect(llm).not.toHaveBeenCalled();
    expect(await prisma.resume.findUniqueOrThrow({ where: { id: resume.id } })).toMatchObject({
      status: "FAILED",
      error: RESUME_MESSAGES.noText,
    });
    expect(await prisma.notification.findFirst()).toMatchObject({ type: "RESUME_FAILED" });
  });

  it("a provider error is retried 3× and then marks the resume FAILED", async () => {
    llm.mockRejectedValue(new Error("OpenAI 503 Service Unavailable"));
    const resume = await storedResume(resumePdf);
    workers = startWorkers();
    await resumeQueue.add(
      "parse",
      { resumeId: resume.id },
      { jobId: "flaky", attempts: 3, backoff: { type: "fixed", delay: 10 } }, // fast retries for the test
    );

    const job = await waitForJobState(resumeQueue, "flaky", "failed");
    expect(job.attemptsMade).toBe(3);
    expect(llm).toHaveBeenCalledTimes(3);
    const row = await prisma.resume.findUniqueOrThrow({ where: { id: resume.id } });
    expect(row).toMatchObject({ status: "FAILED", error: RESUME_MESSAGES.failed, attempts: 3 });
    expect(row.error).not.toContain("503"); // the user never sees provider errors
  });
});

describe("cleanMonth", () => {
  it.each([
    ["2021-02", "2021-02"],
    [" 2021-12 ", "2021-12"],
    ["2021-13", null],
    ["2021-00", null],
    ["Feb 2021", null],
    ["2021", null],
    ["1900-01", null],
    [null, null],
  ])("%j → %j", (input, expected) => {
    expect(cleanMonth(input)).toBe(expected);
  });
});
