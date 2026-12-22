import type TestAgent from "supertest/lib/agent";
import { beforeEach, describe, expect, it } from "vitest";
import { compareSkills, matchScore } from "../src/ai/score";
import { SystemRoleName } from "../src/constant/role";
import { prisma } from "../src/lib/prisma";
import { CandidateService } from "../src/modules/candidate/services/candidate.service";
import { SkillService } from "../src/modules/skill/services/skill.service";
import { EmbeddingRepository } from "../src/modules/embedding/repository/embedding.repository";
import { recruiterWithCompany, resetDb, signedInAs, userIdOf } from "./helpers";

// Tiny hand-made "embeddings": unit vectors in 1536 dims. Cosine similarity of
// axis(0) vs mix(0.9, 1) ≈ 0.9 (close), axis(0) vs axis(2) = 0 (unrelated).
const vec = (parts: Record<number, number>) => {
  const v = Array.from({ length: 1536 }, (_, i) => parts[i] ?? 0);
  const norm = Math.hypot(...v);
  return v.map((x) => x / norm);
};
const FRONTEND = vec({ 0: 1 });
const NEAR_FRONTEND = vec({ 0: 0.9, 1: 0.44 });
const BACKEND_JAVA = vec({ 2: 1 });

interface FeedItem {
  job: { id: string; title: string };
  score: number;
  matchedSkills: string[];
  missingSkills: string[];
}
interface CandidateItem {
  candidate: Record<string, unknown> & { id: string };
  score: number;
  interestedInYou: boolean;
}
const itemsOf = <T>(res: { body: unknown }) => (res.body as { data: { items: T[] } }).data.items;

let recruiter: TestAgent;

async function openJob(
  title: string,
  skills: string[],
  vector: number[] | null,
  extra: object = {},
) {
  const res = await recruiter
    .post("/api/jobs")
    .send({
      title,
      description: `${title} role`,
      employmentType: "FULL_TIME",
      workMode: "REMOTE",
      experienceLevel: "MID",
      location: "Kathmandu",
      skills: skills.map((name) => ({ name, isRequired: true })),
      ...extra,
    })
    .expect(201);
  const { id } = (res.body as { data: { job: { id: string } } }).data.job;
  await recruiter.post(`/api/jobs/${id}/publish`).expect(200);
  if (vector) await EmbeddingRepository.upsert("job", id, vector, "fake");
  return id;
}

// A job seeker with a confirmed profile: skills, an active resume, optionally an embedding.
async function candidate(
  email: string,
  skills: string[],
  vector: number[] | null,
  openToWork = true,
) {
  const agent = await signedInAs(SystemRoleName.JOB_SEEKER, email);
  const id = await CandidateService.getCandidateId(await userIdOf(email));
  const resume = await prisma.resume.create({
    data: {
      candidateId: id,
      s3Key: `resumes/${id}/cv.pdf`,
      fileName: "cv.pdf",
      mimeType: "application/pdf",
      sizeBytes: 1,
      status: "PROCESSED",
    },
  });
  const skillRows = await SkillService.upsertSkills(skills); // normalized like the app does
  await prisma.candidateProfile.update({
    where: { id },
    data: {
      headline: `${skills[0]} developer`,
      openToWork,
      activeResumeId: resume.id,
      skills: { create: skillRows.map((s) => ({ skillId: s.id })) },
    },
  });
  if (vector) await EmbeddingRepository.upsert("candidate", id, vector, "fake");
  return { agent, id };
}

const swipe = (
  candidateId: string,
  jobId: string,
  side: "CANDIDATE" | "RECRUITER",
  direction: "LEFT" | "RIGHT",
) => prisma.swipe.create({ data: { candidateId, jobId, side, direction } });

beforeEach(async () => {
  await resetDb();
  ({ agent: recruiter } = await recruiterWithCompany());
});

describe("GET /api/feed/jobs", () => {
  it("ranks the React job above the Java job for a React dev, with the skill explanation", async () => {
    const javaJob = await openJob("Java Developer", ["Java", "Spring"], BACKEND_JAVA);
    const reactJob = await openJob("React Developer", ["React", "TypeScript"], NEAR_FRONTEND);
    const { agent } = await candidate("dev@test.dev", ["React"], FRONTEND);

    const items = itemsOf<FeedItem>(await agent.get("/api/feed/jobs").expect(200));
    expect(items.map((i) => i.job.id)).toEqual([reactJob, javaJob]);
    expect(items[0]).toMatchObject({ matchedSkills: ["React"], missingSkills: ["TypeScript"] });
    expect(items[1]).toMatchObject({ matchedSkills: [], missingSkills: ["Java", "Spring"] });
    expect(items[0].score).toBeGreaterThan(items[1].score);
  });

  it("never shows swiped, closed, paused, draft or deleted jobs, or jobs whose recruiter passed", async () => {
    const { agent, id: me } = await candidate("dev@test.dev", ["React"], FRONTEND);
    const visible = await openJob("Visible", ["React"], NEAR_FRONTEND);
    const likedIt = await openJob("Liked", ["React"], NEAR_FRONTEND);
    const passedIt = await openJob("Passed", ["React"], NEAR_FRONTEND);
    const recruiterPassed = await openJob("Recruiter passed", ["React"], NEAR_FRONTEND);
    const closed = await openJob("Closed", ["React"], NEAR_FRONTEND);
    const paused = await openJob("Paused", ["React"], NEAR_FRONTEND);
    const deleted = await openJob("Deleted", ["React"], NEAR_FRONTEND);
    await recruiter
      .post("/api/jobs")
      .send({
        title: "Draft",
        description: "x",
        employmentType: "FULL_TIME",
        workMode: "REMOTE",
        experienceLevel: "MID",
        skills: [{ name: "React", isRequired: true }],
      })
      .expect(201);

    await swipe(me, likedIt, "CANDIDATE", "RIGHT");
    await swipe(me, passedIt, "CANDIDATE", "LEFT");
    await swipe(me, recruiterPassed, "RECRUITER", "LEFT");
    await recruiter.post(`/api/jobs/${closed}/close`).expect(200);
    await recruiter.post(`/api/jobs/${paused}/pause`).expect(200);
    await prisma.job.update({ where: { id: deleted }, data: { deletedAt: new Date() } });

    const items = itemsOf<FeedItem>(await agent.get("/api/feed/jobs").expect(200));
    expect(items.map((i) => i.job.id)).toEqual([visible]);
  });

  it("works without any embeddings (cold start): skill overlap decides", async () => {
    const javaJob = await openJob("Java Developer", ["Java"], null);
    const reactJob = await openJob("React Developer", ["React", "Node"], null);
    const { agent } = await candidate("new@test.dev", ["React", "Node"], null);

    const items = itemsOf<FeedItem>(await agent.get("/api/feed/jobs").expect(200));
    expect(items.map((i) => i.job.id)).toEqual([reactJob, javaJob]);
    expect(items.map((i) => i.score)).toEqual([100, 0]); // cold start: coverage only
  });

  it("filters by work mode, level and location (location is plain text, not a pattern)", async () => {
    const remote = await openJob("Remote", ["React"], NEAR_FRONTEND);
    const onsite = await openJob("Onsite", ["React"], NEAR_FRONTEND, {
      workMode: "ONSITE",
      location: "Pokhara",
    });
    const { agent } = await candidate("dev@test.dev", ["React"], FRONTEND);
    const ids = async (query: string) =>
      itemsOf<FeedItem>(await agent.get(`/api/feed/jobs?${query}`).expect(200)).map(
        (i) => i.job.id,
      );

    expect(await ids("workMode=ONSITE")).toEqual([onsite]);
    expect(await ids("location=kathmandu")).toEqual([remote]); // case-insensitive
    expect(await ids("experienceLevel=SENIOR")).toEqual([]);
    expect(await ids("location=%25")).toEqual([]); // a literal "%" matches nothing
    await agent.get("/api/feed/jobs?workMode=MOON").expect(422);
  });

  it("is for job seekers", async () => {
    await recruiter.get("/api/feed/jobs").expect(404);
  });
});

describe("GET /api/jobs/:id/feed", () => {
  it("puts candidates who liked the job first, then by fit; anonymous cards", async () => {
    const jobId = await openJob("React Developer", ["React"], FRONTEND);
    const best = await candidate("best@test.dev", ["React"], NEAR_FRONTEND);
    const fan = await candidate("fan@test.dev", ["Java"], BACKEND_JAVA);
    await swipe(fan.id, jobId, "CANDIDATE", "RIGHT");

    const items = itemsOf<CandidateItem>(
      await recruiter.get(`/api/jobs/${jobId}/feed`).expect(200),
    );
    expect(items.map((i) => [i.candidate.id, i.interestedInYou])).toEqual([
      [fan.id, true],
      [best.id, false],
    ]);
    expect(items[1].score).toBeGreaterThan(items[0].score);
    expect(Object.keys(items[0].candidate)).not.toEqual(expect.arrayContaining(["fullName"]));
    expect(JSON.stringify(items)).not.toContain("@test.dev");
  });

  it("never shows hidden, unconfirmed, already-swiped or not-interested candidates", async () => {
    const jobId = await openJob("React Developer", ["React"], FRONTEND);
    const shown = await candidate("shown@test.dev", ["React"], NEAR_FRONTEND);
    await candidate("hidden@test.dev", ["React"], NEAR_FRONTEND, false);
    const swiped = await candidate("swiped@test.dev", ["React"], NEAR_FRONTEND);
    const declined = await candidate("declined@test.dev", ["React"], NEAR_FRONTEND);
    await signedInAs(SystemRoleName.JOB_SEEKER, "empty@test.dev"); // no confirmed resume
    await swipe(swiped.id, jobId, "RECRUITER", "LEFT");
    await swipe(declined.id, jobId, "CANDIDATE", "LEFT");

    const items = itemsOf<CandidateItem>(
      await recruiter.get(`/api/jobs/${jobId}/feed`).expect(200),
    );
    expect(items.map((i) => i.candidate.id)).toEqual([shown.id]);
  });

  it("only for the company's own OPEN job", async () => {
    const jobId = await openJob("React Developer", ["React"], null);
    const { agent: other } = await recruiterWithCompany("other@test.dev", "Other Co");
    await other.get(`/api/jobs/${jobId}/feed`).expect(404);

    await recruiter.post(`/api/jobs/${jobId}/pause`).expect(200);
    await recruiter.get(`/api/jobs/${jobId}/feed`).expect(409);

    const seeker = await signedInAs(SystemRoleName.JOB_SEEKER);
    await seeker.get(`/api/jobs/${jobId}/feed`).expect(403);
  });
});

describe("score", () => {
  it("stretches similarity, weights it 70/30 with skill coverage, and falls back to coverage", () => {
    expect(matchScore(0.7, 1)).toBe(100);
    expect(matchScore(0.2, 0)).toBe(0);
    expect(matchScore(0.45, 0.5)).toBe(50); // 0.7 × 0.5 + 0.3 × 0.5
    expect(matchScore(0.95, 0)).toBe(70); // clamped
    expect(matchScore(null, 0.5)).toBe(50);
  });

  it("explains skills: matched (any), missing (required only), coverage of required", () => {
    const job = [
      { name: "React", slug: "react", isRequired: true },
      { name: "Go", slug: "go", isRequired: true },
      { name: "GraphQL", slug: "graphql", isRequired: false },
    ];
    expect(compareSkills(job, new Set(["react", "graphql"]))).toEqual({
      matchedSkills: ["React", "GraphQL"],
      missingSkills: ["Go"],
      coverage: 0.5,
    });
    expect(compareSkills([], new Set()).coverage).toBe(1);
  });
});
