import { Queue, type Worker } from "bullmq";
import type TestAgent from "supertest/lib/agent";
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getEmbeddings } from "../src/ai/models";
import { SystemRoleName } from "../src/constant/role";
import { prisma } from "../src/lib/prisma";
import { CandidateService } from "../src/modules/candidate/services/candidate.service";
import { EmbeddingService } from "../src/modules/embedding/services/embedding.service";
import { queueConnection } from "../src/queue/connection";
import { QUEUE, type EmbedJob } from "../src/queue/queues";
import { startWorkers } from "../src/queue/startWorkers";
import { recruiterWithCompany, resetDb, signedInAs, userIdOf, waitForJobState } from "./helpers";

// ---- fake embeddings: tests never call OpenAI ----
vi.mock("../src/ai/models", () => ({
  getEmbeddings: vi.fn(),
  assertAiConfigured: vi.fn(),
  EMBEDDING_DIMENSIONS: 1536,
}));
const embedQuery = vi.fn<(text: string) => Promise<number[]>>();
vi.mocked(getEmbeddings).mockReturnValue({ embedQuery } as unknown as ReturnType<
  typeof getEmbeddings
>);
const fakeVector = (first: number) => Array.from({ length: 1536 }, (_, i) => (i === 0 ? first : 0));

const embedQueue = new Queue<EmbedJob>(QUEUE.embed, { connection: queueConnection });
let workers: Worker[] = [];
afterEach(async () => {
  await Promise.all(workers.map((w) => w.close(true)));
  workers = [];
});
afterAll(() => embedQueue.close());

const queuedEmbed = async (jobId: string) => (await embedQueue.getJob(jobId))?.data;

async function storedEmbedding(kind: "candidate" | "job", id: string) {
  const rows =
    kind === "candidate"
      ? await prisma.$queryRaw<{ dims: number; first: number; model: string }[]>`
          SELECT vector_dims(embedding) AS dims, (embedding::real[])[1] AS first, model
          FROM ai.candidate_embeddings WHERE candidate_id = ${id}`
      : await prisma.$queryRaw<{ dims: number; first: number; model: string }[]>`
          SELECT vector_dims(embedding) AS dims, (embedding::real[])[1] AS first, model
          FROM ai.job_embeddings WHERE job_id = ${id}`;
  return rows[0] ?? null;
}

// A job seeker with a confirmed-looking profile (the rows confirm would write).
async function candidateWithProfile(email = "job_seeker@test.dev") {
  const agent = await signedInAs(SystemRoleName.JOB_SEEKER, email);
  const candidateId = await CandidateService.getCandidateId(await userIdOf(email));
  const [react, node] = await Promise.all(
    ["React", "Node.js"].map((name) =>
      prisma.skill.create({ data: { name, slug: name.toLowerCase().replace(".", "") } }),
    ),
  );
  await prisma.candidateProfile.update({
    where: { id: candidateId },
    data: {
      headline: "Frontend Engineer",
      experienceLevel: "MID",
      yearsOfExperience: 4,
      skills: { create: [{ skillId: react.id }, { skillId: node.id }] },
      experiences: { create: [{ company: "Acme", title: "Frontend Engineer" }] },
    },
  });
  return { agent, candidateId };
}

const job = {
  title: "React Developer",
  description: "Build the swipe UI.",
  employmentType: "FULL_TIME",
  workMode: "REMOTE",
  experienceLevel: "MID",
  skills: [
    { name: "React", isRequired: true },
    { name: "GraphQL", isRequired: false },
  ],
};

const createJob = async (agent: TestAgent) =>
  ((await agent.post("/api/jobs").send(job).expect(201)).body as { data: { job: { id: string } } })
    .data.job.id;

beforeEach(async () => {
  await resetDb();
  embedQuery.mockReset().mockResolvedValue(fakeVector(0.5));
});

describe("EmbeddingService", () => {
  it("embeds a candidate: a 1536-dim row, the model name and embeddedAt", async () => {
    const { candidateId } = await candidateWithProfile();
    expect(await EmbeddingService.embed("candidate", candidateId)).toBe("embedded");

    expect(await storedEmbedding("candidate", candidateId)).toEqual({
      dims: 1536,
      first: 0.5,
      model: "text-embedding-3-small",
    });
    const text = embedQuery.mock.calls[0][0];
    expect(text).toContain("Headline: Frontend Engineer");
    expect(text).toContain("Skills: Node.js, React"); // sorted: same profile → same text
    expect(text).toContain("Recent roles: Frontend Engineer at Acme");
    const profile = await prisma.candidateProfile.findUniqueOrThrow({ where: { id: candidateId } });
    expect(profile.embeddedAt).toBeInstanceOf(Date);
  });

  it("is idempotent: running again replaces the vector, still one row", async () => {
    const { candidateId } = await candidateWithProfile();
    await EmbeddingService.embed("candidate", candidateId);
    embedQuery.mockResolvedValue(fakeVector(0.25));
    await EmbeddingService.embed("candidate", candidateId);

    expect((await storedEmbedding("candidate", candidateId))?.first).toBe(0.25);
    const [{ count }] = await prisma.$queryRaw<{ count: number }[]>`
      SELECT count(*)::int AS count FROM ai.candidate_embeddings`;
    expect(count).toBe(1);
  });

  it("skips an empty profile, a deleted candidate and a draft job, without an API call", async () => {
    await signedInAs(SystemRoleName.JOB_SEEKER);
    const emptyId = await CandidateService.getCandidateId(await userIdOf("job_seeker@test.dev"));
    expect(await EmbeddingService.embed("candidate", emptyId)).toBe("skipped");
    expect(await EmbeddingService.embed("candidate", crypto.randomUUID())).toBe("skipped");

    const { agent } = await recruiterWithCompany();
    const draftId = await createJob(agent);
    expect(await EmbeddingService.embed("job", draftId)).toBe("skipped");
    expect(embedQuery).not.toHaveBeenCalled();
  });

  it("rejects a vector of the wrong size (nothing is stored)", async () => {
    const { candidateId } = await candidateWithProfile();
    embedQuery.mockResolvedValue([0.1, 0.2]);
    await expect(EmbeddingService.embed("candidate", candidateId)).rejects.toThrow("1536");
    expect(await storedEmbedding("candidate", candidateId)).toBeNull();
  });

  it("deleting the candidate or the job deletes its embedding (cascade)", async () => {
    const { candidateId } = await candidateWithProfile();
    await EmbeddingService.embed("candidate", candidateId);
    const { agent } = await recruiterWithCompany();
    const jobId = await createJob(agent);
    await agent.post(`/api/jobs/${jobId}/publish`).expect(200);
    await EmbeddingService.embed("job", jobId);
    expect(await storedEmbedding("job", jobId)).not.toBeNull();

    await prisma.user.delete({ where: { email: "job_seeker@test.dev" } });
    await prisma.job.delete({ where: { id: jobId } });
    expect(await storedEmbedding("candidate", candidateId)).toBeNull();
    expect(await storedEmbedding("job", jobId)).toBeNull();
  });
});

describe("triggers", () => {
  it("publishing a job queues it, and so does editing what it's matched on while OPEN", async () => {
    const { agent } = await recruiterWithCompany();
    const id = await createJob(agent);
    await agent.patch(`/api/jobs/${id}`).send({ title: "Draft edit" }).expect(200);
    expect(await queuedEmbed(`job-${id}`)).toBeUndefined(); // drafts aren't matched

    await agent.post(`/api/jobs/${id}/publish`).expect(200);
    expect(await queuedEmbed(`job-${id}`)).toEqual({ kind: "job", id });

    await embedQueue.obliterate({ force: true });
    await agent.patch(`/api/jobs/${id}`).send({ openings: 3 }).expect(200);
    expect(await queuedEmbed(`job-${id}`)).toBeUndefined(); // not part of the text
    await agent.patch(`/api/jobs/${id}`).send({ description: "Now with GraphQL." }).expect(200);
    expect(await queuedEmbed(`job-${id}`)).toEqual({ kind: "job", id });
  });

  it("editing the candidate headline queues it; toggling openToWork doesn't", async () => {
    const { agent, candidateId } = await candidateWithProfile();
    await agent.patch("/api/candidates/me").send({ openToWork: false }).expect(200);
    expect(await queuedEmbed(`candidate-${candidateId}`)).toBeUndefined();
    await agent.patch("/api/candidates/me").send({ headline: "Full-stack Engineer" }).expect(200);
    expect(await queuedEmbed(`candidate-${candidateId}`)).toEqual({
      kind: "candidate",
      id: candidateId,
    });
  });

  it("the worker processes a queued job end to end", async () => {
    const { agent, candidateId } = await candidateWithProfile();
    workers = startWorkers();
    await agent.patch("/api/candidates/me").send({ headline: "Full-stack Engineer" }).expect(200);

    await waitForJobState(embedQueue, `candidate-${candidateId}`, "completed");
    expect(embedQuery.mock.calls[0][0]).toContain("Headline: Full-stack Engineer");
    expect((await storedEmbedding("candidate", candidateId))?.dims).toBe(1536);
  });
});
