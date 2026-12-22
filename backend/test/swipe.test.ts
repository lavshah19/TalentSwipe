import type TestAgent from "supertest/lib/agent";
import { beforeEach, describe, expect, it } from "vitest";
import { SystemRoleName } from "../src/constant/role";
import { prisma } from "../src/lib/prisma";
import { confirmedCandidate, openJob, recruiterWithCompany, resetDb, signedInAs } from "./helpers";

interface SwipeResult {
  matched: boolean;
  matchId?: string;
}
const resultOf = (res: { body: unknown }) => (res.body as { data: SwipeResult }).data;

let recruiter: TestAgent;
let seeker: TestAgent;
let candidateId: string;
let jobId: string;

const candidateSwipe = (direction: string, job = jobId) =>
  seeker.post("/api/swipes").send({ jobId: job, direction });
const recruiterSwipe = (direction: string, candidate = candidateId, job = jobId) =>
  recruiter.post("/api/swipes").send({ jobId: job, candidateId: candidate, direction });

beforeEach(async () => {
  await resetDb();
  ({ agent: recruiter } = await recruiterWithCompany());
  jobId = await openJob(recruiter, "React Developer", ["React", "TypeScript"]);
  ({ agent: seeker, id: candidateId } = await confirmedCandidate("dev@test.dev", ["React"]));
});

describe("POST /api/swipes", () => {
  it("both sides RIGHT → a match (whoever swipes second gets matched: true)", async () => {
    expect(resultOf(await candidateSwipe("RIGHT").expect(200))).toEqual({ matched: false });
    const second = resultOf(await recruiterSwipe("RIGHT").expect(200));

    expect(second.matched).toBe(true);
    const match = await prisma.match.findUniqueOrThrow({ where: { id: second.matchId } });
    expect(match).toMatchObject({ candidateId, jobId, stage: "MATCHED", score: 50 }); // 1 of 2 required skills
  });

  it("stores who swiped and the score the card showed", async () => {
    await candidateSwipe("RIGHT").expect(200);
    const swipe = await prisma.swipe.findFirstOrThrow();
    const me = await prisma.candidateProfile.findUniqueOrThrow({ where: { id: candidateId } });
    expect(swipe).toMatchObject({
      side: "CANDIDATE",
      direction: "RIGHT",
      score: 50,
      swipedById: me.userId,
    });
  });

  it("a repeated swipe updates the direction instead of adding a row", async () => {
    await candidateSwipe("LEFT").expect(200);
    await candidateSwipe("RIGHT").expect(200);
    expect(await prisma.swipe.findMany()).toEqual([
      expect.objectContaining({ direction: "RIGHT" }),
    ]);

    await recruiterSwipe("RIGHT").expect(200);
    const again = resultOf(await recruiterSwipe("RIGHT").expect(200)); // already matched: same match
    expect(again.matched).toBe(true);
    expect(await prisma.match.count()).toBe(1);
  });

  it("LEFT never matches", async () => {
    await recruiterSwipe("RIGHT").expect(200);
    expect(resultOf(await candidateSwipe("LEFT").expect(200))).toEqual({ matched: false });
    await candidateSwipe("RIGHT").expect(200);
    await recruiterSwipe("LEFT").expect(200);
    await candidateSwipe("RIGHT").expect(200);
    expect(await prisma.match.count()).toBe(1); // only from the moment both were RIGHT
    await prisma.match.deleteMany();
    expect(resultOf(await candidateSwipe("RIGHT").expect(200))).toEqual({ matched: false }); // recruiter is LEFT now
  });

  it("concurrency: both sides RIGHT at the same moment → exactly one match, 20 times", async () => {
    for (let run = 0; run < 20; run++) {
      await prisma.match.deleteMany();
      await prisma.swipe.deleteMany();
      const results = await Promise.all([candidateSwipe("RIGHT"), recruiterSwipe("RIGHT")]);
      results.forEach((res) => expect(res.status).toBe(200));
      expect(await prisma.match.count()).toBe(1);
      expect(results.some((res) => resultOf(res).matched)).toBe(true);
    }
  });

  it("409 on a job that isn't open, 404 on a draft or unknown job", async () => {
    await recruiter.post(`/api/jobs/${jobId}/close`).expect(200);
    await candidateSwipe("RIGHT").expect(409);
    await recruiterSwipe("RIGHT").expect(409);

    const res = await recruiter
      .post("/api/jobs")
      .send({
        title: "Draft",
        description: "x",
        employmentType: "FULL_TIME",
        workMode: "REMOTE",
        experienceLevel: "MID",
      })
      .expect(201);
    await candidateSwipe(
      "RIGHT",
      (res.body as { data: { job: { id: string } } }).data.job.id,
    ).expect(404);
    await candidateSwipe("RIGHT", crypto.randomUUID()).expect(404);
  });

  it("recruiters: only their own company's jobs, only candidates open to work", async () => {
    const { agent: other } = await recruiterWithCompany("other@test.dev", "Other Co");
    await other.post("/api/swipes").send({ jobId, candidateId, direction: "RIGHT" }).expect(404);

    const { id: hidden } = await confirmedCandidate("hidden@test.dev", ["React"], false);
    await recruiterSwipe("RIGHT", hidden).expect(409);
    await recruiterSwipe("RIGHT", crypto.randomUUID()).expect(404);

    const noCompany = await signedInAs(SystemRoleName.RECRUITER, "new@test.dev");
    await noCompany
      .post("/api/swipes")
      .send({ jobId, candidateId, direction: "RIGHT" })
      .expect(403);
  });

  it("422 for the wrong fields for your role or a bad direction", async () => {
    await seeker.post("/api/swipes").send({ jobId, candidateId, direction: "RIGHT" }).expect(422);
    await recruiter.post("/api/swipes").send({ jobId, direction: "RIGHT" }).expect(422);
    await candidateSwipe("UP").expect(422);
  });
});
