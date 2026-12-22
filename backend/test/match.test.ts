import type TestAgent from "supertest/lib/agent";
import { beforeEach, describe, expect, it } from "vitest";
import { SystemRoleName } from "../src/constant/role";
import { prisma } from "../src/lib/prisma";
import {
  confirmedCandidate,
  openJob,
  recruiterWithCompany,
  resetDb,
  signedInAs,
  userIdOf,
} from "./helpers";

interface MatchBody {
  id: string;
  stage: string;
  job: Record<string, unknown> & { id: string; title: string };
  candidate: Record<string, unknown> & { id: string; fullName: string | null };
  explanation?: unknown;
}
const matchesOf = (res: { body: unknown }) =>
  (res.body as { data: { matches: MatchBody[] } }).data.matches;
const matchOf = (res: { body: unknown }) => (res.body as { data: { match: MatchBody } }).data.match;

let recruiter: TestAgent;
let companyId: string;
let seeker: TestAgent;
let candidateId: string;

// Both sides swipe RIGHT → the match id.
async function mutual(jobId: string, candidate = candidateId, agent = seeker) {
  await agent.post("/api/swipes").send({ jobId, direction: "RIGHT" }).expect(200);
  const res = await recruiter
    .post("/api/swipes")
    .send({ jobId, candidateId: candidate, direction: "RIGHT" })
    .expect(200);
  return (res.body as { data: { matchId: string } }).data.matchId;
}

beforeEach(async () => {
  await resetDb();
  let company;
  ({ agent: recruiter, company } = await recruiterWithCompany());
  companyId = company.id;
  ({ agent: seeker, id: candidateId } = await confirmedCandidate("dev@test.dev", ["React"]));
});

describe("match creation", () => {
  it("stores the explanation and notifies the candidate and every recruiter of the company, once", async () => {
    await signedInAs(SystemRoleName.RECRUITER, "teammate@test.dev"); // a second recruiter of Acme
    await prisma.recruiterProfile.create({
      data: { userId: await userIdOf("teammate@test.dev"), companyId },
    });
    const jobId = await openJob(recruiter, "React Developer", ["React", "Go"]);
    const matchId = await mutual(jobId);
    await recruiter
      .post("/api/swipes")
      .send({ jobId, candidateId, direction: "RIGHT" })
      .expect(200); // again

    const match = await prisma.match.findUniqueOrThrow({ where: { id: matchId } });
    expect(match.explanation).toEqual({
      score: 50,
      matchedSkills: ["React"],
      missingSkills: ["Go"],
    });

    const notifications = await prisma.notification.findMany({
      where: { type: "NEW_MATCH" },
      include: { user: { select: { email: true } } },
    });
    expect(notifications.map((n) => n.user.email).sort()).toEqual([
      "admin@test.dev",
      "dev@test.dev",
      "teammate@test.dev",
    ]);
    const forCandidate = notifications.find((n) => n.user.email === "dev@test.dev")!;
    expect(forCandidate.payload).toMatchObject({
      matchId,
      jobId,
      body: "Acme is interested in you for React Developer.",
    });
  });
});

describe("GET /api/matches", () => {
  it("both sides see the match, with the candidate's name now visible", async () => {
    const jobId = await openJob(recruiter, "React Developer", ["React"]);
    const matchId = await mutual(jobId);

    const mine = matchesOf(await seeker.get("/api/matches").expect(200));
    const theirs = matchesOf(await recruiter.get("/api/matches").expect(200));
    expect(mine.map((m) => m.id)).toEqual([matchId]);
    expect(theirs.map((m) => m.id)).toEqual([matchId]);
    expect(theirs[0]).toMatchObject({
      stage: "MATCHED",
      job: { id: jobId, title: "React Developer", company: { name: "Acme" } },
      candidate: { id: candidateId, fullName: "Test User" },
    });
    expect(theirs[0].job).not.toHaveProperty("companyId");
    expect(theirs[0].candidate).not.toHaveProperty("userId");
  });

  it("recruiters can filter by job and stage; others' matches never show", async () => {
    const jobA = await openJob(recruiter, "Job A", ["React"]);
    const jobB = await openJob(recruiter, "Job B", ["React"]);
    const matchA = await mutual(jobA);
    await mutual(jobB);
    const { agent: other } = await recruiterWithCompany("other@test.dev", "Other Co");

    expect(
      matchesOf(await recruiter.get(`/api/matches?jobId=${jobA}`).expect(200)).map((m) => m.id),
    ).toEqual([matchA]);
    expect(matchesOf(await recruiter.get("/api/matches?stage=HIRED").expect(200))).toEqual([]);
    expect(matchesOf(await other.get("/api/matches").expect(200))).toEqual([]);
    await recruiter.get("/api/matches?stage=DREAMING").expect(422);

    const noCompany = await signedInAs(SystemRoleName.RECRUITER, "new@test.dev");
    await noCompany.get("/api/matches").expect(403);
  });
});

describe("GET /api/matches/:id", () => {
  it("returns the match with its explanation to both participants", async () => {
    const jobId = await openJob(recruiter, "React Developer", ["React"]);
    const matchId = await mutual(jobId);
    for (const agent of [seeker, recruiter]) {
      const match = matchOf(await agent.get(`/api/matches/${matchId}`).expect(200));
      expect(match.explanation).toEqual({
        score: 100,
        matchedSkills: ["React"],
        missingSkills: [],
      });
    }
  });

  it("404 for anyone who isn't a participant", async () => {
    const jobId = await openJob(recruiter, "React Developer", ["React"]);
    const matchId = await mutual(jobId);
    const { agent: otherSeeker } = await confirmedCandidate("other-dev@test.dev", ["React"]);
    const { agent: otherRecruiter } = await recruiterWithCompany("other@test.dev", "Other Co");

    await otherSeeker.get(`/api/matches/${matchId}`).expect(404);
    await otherRecruiter.get(`/api/matches/${matchId}`).expect(404);
    await seeker.get(`/api/matches/${crypto.randomUUID()}`).expect(404);
  });
});
