import type TestAgent from "supertest/lib/agent";
import { beforeEach, describe, expect, it } from "vitest";
import { MatchStage } from "../src/generated/prisma/client";
import { SystemRoleName } from "../src/constant/role";
import { prisma } from "../src/lib/prisma";
import { canChangeStage } from "../src/modules/match/utils/canChangeStage";
import {
  confirmedCandidate,
  openJob,
  recruiterWithCompany,
  resetDb,
  signedInAs,
  userIdOf,
} from "./helpers";

const STAGES = Object.values(MatchStage);

// Every allowed move, written out by hand. Anything not listed must be refused.
const ALLOWED = {
  RECRUITER: [
    "MATCHED→SCREENING",
    "MATCHED→INTERVIEW",
    "MATCHED→OFFER",
    "MATCHED→HIRED",
    "MATCHED→REJECTED",
    "SCREENING→INTERVIEW",
    "SCREENING→OFFER",
    "SCREENING→HIRED",
    "SCREENING→REJECTED",
    "INTERVIEW→OFFER",
    "INTERVIEW→HIRED",
    "INTERVIEW→REJECTED",
    "OFFER→HIRED",
    "OFFER→REJECTED",
  ],
  CANDIDATE: ["MATCHED→WITHDRAWN", "SCREENING→WITHDRAWN", "INTERVIEW→WITHDRAWN", "OFFER→WITHDRAWN"],
};

describe("canChangeStage: the full transition table", () => {
  for (const side of ["RECRUITER", "CANDIDATE"] as const) {
    it(`${side}: exactly the listed moves are allowed (${STAGES.length}×${STAGES.length} pairs)`, () => {
      const allowed = STAGES.flatMap((from) =>
        STAGES.filter((to) => canChangeStage(side, from, to)).map((to) => `${from}→${to}`),
      );
      expect(allowed.sort()).toEqual([...ALLOWED[side]].sort());
    });
  }
});

describe("PATCH /api/matches/:id/stage", () => {
  let recruiter: TestAgent;
  let seeker: TestAgent;
  let matchId: string;

  const move = (agent: TestAgent, stage: string, expectedStage: string) =>
    agent.patch(`/api/matches/${matchId}/stage`).send({ stage, expectedStage });
  const stageNow = async () =>
    (await prisma.match.findUniqueOrThrow({ where: { id: matchId } })).stage;

  beforeEach(async () => {
    await resetDb();
    ({ agent: recruiter } = await recruiterWithCompany());
    const jobId = await openJob(recruiter, "React Developer", ["React"]);
    let candidateId: string;
    ({ agent: seeker, id: candidateId } = await confirmedCandidate("dev@test.dev", ["React"]));
    await seeker.post("/api/swipes").send({ jobId, direction: "RIGHT" }).expect(200);
    const res = await recruiter
      .post("/api/swipes")
      .send({ jobId, candidateId, direction: "RIGHT" })
      .expect(200);
    matchId = (res.body as { data: { matchId: string } }).data.matchId;
    await prisma.notification.deleteMany(); // the NEW_MATCH ones
  });

  it("a recruiter moves forward (skipping is fine) and the candidate is notified", async () => {
    const res = await move(recruiter, "INTERVIEW", "MATCHED").expect(200);
    expect((res.body as { data: { match: { stage: string } } }).data.match.stage).toBe("INTERVIEW");

    const [notification] = await prisma.notification.findMany();
    expect(notification).toMatchObject({
      type: "STAGE_CHANGED",
      userId: await userIdOf("dev@test.dev"),
    });
    expect(notification.payload).toMatchObject({
      matchId,
      body: "Your application for React Developer moved to interview.",
    });

    await move(recruiter, "SCREENING", "INTERVIEW").expect(409); // never backwards
    await move(recruiter, "HIRED", "INTERVIEW").expect(200);
    await move(recruiter, "REJECTED", "HIRED").expect(409); // final
  });

  it("a stale expectedStage is a 409, never a silent overwrite", async () => {
    await move(recruiter, "SCREENING", "MATCHED").expect(200);
    await move(recruiter, "INTERVIEW", "MATCHED").expect(409);
    expect(await stageNow()).toBe("SCREENING");
  });

  it("two recruiters at once with the same expectedStage: one wins, one gets 409", async () => {
    const teammate = await signedInAs(SystemRoleName.RECRUITER, "teammate@test.dev");
    const company = await prisma.company.findFirstOrThrow();
    await prisma.recruiterProfile.create({
      data: { userId: await userIdOf("teammate@test.dev"), companyId: company.id },
    });

    const results = await Promise.all([
      move(recruiter, "SCREENING", "MATCHED"),
      move(teammate, "REJECTED", "MATCHED"),
    ]);
    expect(results.map((r) => r.status).sort()).toEqual([200, 409]);
  });

  it("a candidate can withdraw, but can't set HIRED or any recruiter stage", async () => {
    await move(seeker, "HIRED", "MATCHED").expect(403);
    await move(seeker, "SCREENING", "MATCHED").expect(403);
    await move(recruiter, "WITHDRAWN", "MATCHED").expect(403); // and the reverse

    await move(seeker, "WITHDRAWN", "MATCHED").expect(200);
    const [notification] = await prisma.notification.findMany({ include: { user: true } });
    expect(notification).toMatchObject({
      type: "STAGE_CHANGED",
      user: { email: "admin@test.dev" },
    });
    expect(notification.payload).toMatchObject({
      body: "Test User withdrew from React Developer.",
    });
    await move(recruiter, "SCREENING", "WITHDRAWN").expect(409); // final for the recruiter too
  });

  it("404 for non-participants, 422 for a bad body", async () => {
    const { agent: other } = await recruiterWithCompany("other@test.dev", "Other Co");
    await move(other, "SCREENING", "MATCHED").expect(404);
    await move(recruiter, "PROMOTED", "MATCHED").expect(422);
    await recruiter.patch(`/api/matches/${matchId}/stage`).send({ stage: "SCREENING" }).expect(422);
    expect(await stageNow()).toBe("MATCHED");
  });
});
