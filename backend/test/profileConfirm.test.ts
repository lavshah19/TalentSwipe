import { Queue, UnrecoverableError, Worker } from "bullmq";
import type TestAgent from "supertest/lib/agent";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { ResumeDraft } from "../src/ai/resume/schema";
import { SystemRoleName } from "../src/constant/role";
import { prisma } from "../src/lib/prisma";
import { CandidateService } from "../src/modules/candidate/services/candidate.service";
import { queueConnection } from "../src/queue/connection";
import { QUEUE, enqueueResumeParse } from "../src/queue/queues";
import { resetDb, signedInAs, userIdOf, waitForJobState } from "./helpers";

const draft: ResumeDraft = {
  headline: "Frontend Engineer",
  summary: "Builds web apps.",
  location: "Kathmandu",
  yearsOfExperience: 4,
  experienceLevel: "MID",
  skills: [
    { name: "React", slug: "react", years: 4 },
    { name: "Node.js", slug: "nodejs", years: null },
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

// The confirm body a review screen would send: the draft, with one edit and one added skill.
const confirmBody = (resumeId: string) => ({
  resumeId,
  ...draft,
  headline: "Senior Frontend Engineer",
  skills: [
    { name: "React", years: 4 },
    { name: "ReactJS", years: 5 }, // same skill: merged, higher years
    { name: "Node.js", years: null },
    { name: "TypeScript", years: 2, edited: true }, // added by the candidate
  ],
  experiences: draft.experiences.map((e) => ({ ...e, edited: true })),
  educations: draft.educations,
});

const embedQueue = new Queue(QUEUE.embed, { connection: queueConnection });
const resumeQueue = new Queue(QUEUE.resumeParse, { connection: queueConnection });
afterAll(() => Promise.all([embedQueue.close(), resumeQueue.close()]));

// Lets a throwaway worker finish (or fail) the job, so its id is kept as a *finished* job.
async function finishJob(queue: Queue, jobId: string, outcome: "completed" | "failed") {
  const worker = new Worker(
    queue.name,
    () =>
      outcome === "failed" ? Promise.reject(new UnrecoverableError("old")) : Promise.resolve(),
    { connection: queueConnection },
  );
  await waitForJobState(queue, jobId, outcome);
  await worker.close();
}

let seeker: TestAgent;
let candidateId: string;

async function resume(status: "UPLOADED" | "PROCESSED" | "FAILED", owner = candidateId) {
  return prisma.resume.create({
    data: {
      candidateId: owner,
      s3Key: `resumes/${owner}/${crypto.randomUUID()}.pdf`,
      fileName: "cv.pdf",
      mimeType: "application/pdf",
      sizeBytes: 100,
      status,
      parsedData: status === "PROCESSED" ? draft : undefined,
    },
  });
}

// Typed views of response bodies
interface Profile {
  skills: unknown[];
  experiences: { startDate: string }[];
  educations: unknown[];
}
const dataOf = (res: { body: unknown }) => (res.body as { data: Record<string, unknown> }).data;
const profileOf = (res: { body: unknown }) => dataOf(res).profile as Profile;

const confirm = (body: object) => seeker.post("/api/candidates/me/profile/confirm").send(body);

beforeEach(async () => {
  await resetDb();
  seeker = await signedInAs(SystemRoleName.JOB_SEEKER);
  candidateId = await CandidateService.getCandidateId(await userIdOf("job_seeker@test.dev"));
});

describe("GET /api/candidates/me/resumes/:id/draft", () => {
  it("returns the AI draft of a processed resume", async () => {
    const { id } = await resume("PROCESSED");
    const res = await seeker.get(`/api/candidates/me/resumes/${id}/draft`).expect(200);
    expect(dataOf(res)).toEqual({ resumeId: id, draft });
  });

  it("409 while the resume isn't processed", async () => {
    const { id } = await resume("UPLOADED");
    await seeker.get(`/api/candidates/me/resumes/${id}/draft`).expect(409);
  });

  it("404 for another candidate's resume", async () => {
    await signedInAs(SystemRoleName.JOB_SEEKER, "other@test.dev");
    const otherId = await CandidateService.getCandidateId(await userIdOf("other@test.dev"));
    const { id } = await resume("PROCESSED", otherId);
    await seeker.get(`/api/candidates/me/resumes/${id}/draft`).expect(404);
  });
});

describe("POST /api/candidates/me/profile/confirm", () => {
  it("writes the reviewed data as the live profile and enqueues the embedding", async () => {
    const { id } = await resume("PROCESSED");
    const res = await confirm(confirmBody(id)).expect(200);
    const profile = profileOf(res);

    expect(profile).toMatchObject({
      headline: "Senior Frontend Engineer",
      yearsOfExperience: 4,
      experienceLevel: "MID",
      activeResumeId: id,
    });
    expect(profile.skills).toEqual([
      expect.objectContaining({ slug: "nodejs", yearsOfExperience: null, source: "AI" }),
      expect.objectContaining({ slug: "react", yearsOfExperience: 5, source: "AI" }),
      expect.objectContaining({ slug: "typescript", yearsOfExperience: 2, source: "MANUAL" }),
    ]);
    expect(profile.experiences).toEqual([
      expect.objectContaining({ company: "Acme", source: "MANUAL", endDate: null }),
    ]);
    expect(profile.experiences[0].startDate).toMatch(/^2021-02-01/);
    expect(profile.educations).toEqual([expect.objectContaining({ source: "AI" })]);

    const job = await embedQueue.getJob(`candidate-${candidateId}`);
    expect(job?.data).toEqual({ kind: "candidate", id: candidateId });
  });

  it("replaces the previous profile data, and re-embeds after an earlier embed finished", async () => {
    await confirm(confirmBody((await resume("PROCESSED")).id)).expect(200);
    await finishJob(embedQueue, `candidate-${candidateId}`, "completed");

    const second = await resume("PROCESSED");
    await confirm({
      ...confirmBody(second.id),
      skills: [{ name: "Go", years: 1 }],
      experiences: [],
    }).expect(200);

    const rows = await prisma.candidateProfile.findUniqueOrThrow({
      where: { id: candidateId },
      include: { skills: { include: { skill: true } }, experiences: true },
    });
    expect(rows.skills.map((s) => s.skill.slug)).toEqual(["go"]);
    expect(rows.experiences).toEqual([]);
    expect(rows.activeResumeId).toBe(second.id);
    expect(await embedQueue.getJob(`candidate-${candidateId}`).then((j) => j?.getState())).toBe(
      "waiting",
    );
  });

  it("is atomic: a failure mid-way leaves the old profile intact", async () => {
    const first = await resume("PROCESSED");
    await confirm(confirmBody(first.id)).expect(200);

    // Let every write of the second confirm happen, then fail before the commit.
    const realTransaction = prisma.$transaction.bind(prisma);
    const spy = vi.spyOn(prisma, "$transaction").mockImplementationOnce(((
      fn: (tx: unknown) => Promise<unknown>,
    ) =>
      realTransaction(async (tx) => {
        await fn(tx);
        throw new Error("forced failure");
      })) as unknown as typeof prisma.$transaction);

    const second = await resume("PROCESSED");
    await confirm({ ...confirmBody(second.id), headline: "Changed", skills: [] }).expect(500);
    spy.mockRestore();

    const profile = profileOf(await seeker.get("/api/candidates/me").expect(200));
    expect(profile).toMatchObject({
      headline: "Senior Frontend Engineer",
      activeResumeId: first.id,
    });
    expect(profile.skills).toHaveLength(3);
    expect(profile.experiences).toHaveLength(1);
  });

  it("404 for another candidate's resume, 409 for one that isn't processed", async () => {
    await signedInAs(SystemRoleName.JOB_SEEKER, "other@test.dev");
    const otherId = await CandidateService.getCandidateId(await userIdOf("other@test.dev"));
    await confirm(confirmBody((await resume("PROCESSED", otherId)).id)).expect(404);
    await confirm(confirmBody((await resume("FAILED")).id)).expect(409);
    expect(await prisma.candidateSkill.count()).toBe(0);
  });

  it("422 for invalid data", async () => {
    const { id } = await resume("PROCESSED");
    const bad = (patch: object) => confirm({ ...confirmBody(id), ...patch }).expect(422);
    await bad({ experiences: [{ ...draft.experiences[0], startDate: "Feb 2021" }] });
    await bad({
      experiences: [{ ...draft.experiences[0], startDate: "2022-01", endDate: "2021-01" }],
    });
    await bad({ headline: undefined }); // every key is required
    await bad({ skills: [{ name: "", years: null }] });
  });

  it("is for job seekers only", async () => {
    const recruiter = await signedInAs(SystemRoleName.RECRUITER);
    await recruiter.post("/api/candidates/me/profile/confirm").send({}).expect(403);
  });
});

describe("POST /api/candidates/me/resumes/:id/retry", () => {
  it("re-queues a failed resume, even though its old failed job is still kept", async () => {
    const { id } = await resume("FAILED");
    await enqueueResumeParse(id);
    await finishJob(resumeQueue, `resume-${id}`, "failed");

    const res = await seeker.post(`/api/candidates/me/resumes/${id}/retry`).expect(202);
    expect(dataOf(res).resume).toMatchObject({ id, status: "UPLOADED", error: null });
    expect(await resumeQueue.getJob(`resume-${id}`).then((j) => j?.getState())).toBe("waiting");
  });

  it("409 for a processed resume, 404 for someone else's", async () => {
    await seeker
      .post(`/api/candidates/me/resumes/${(await resume("PROCESSED")).id}/retry`)
      .expect(409);
    await signedInAs(SystemRoleName.JOB_SEEKER, "other@test.dev");
    const otherId = await CandidateService.getCandidateId(await userIdOf("other@test.dev"));
    await seeker
      .post(`/api/candidates/me/resumes/${(await resume("FAILED", otherId)).id}/retry`)
      .expect(404);
  });
});
