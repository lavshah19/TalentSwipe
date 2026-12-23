import request from "supertest";
import type TestAgent from "supertest/lib/agent";
import { beforeEach, describe, expect, it } from "vitest";
import app from "../src/app";
import { prisma } from "../src/lib/prisma";
import { SystemRoleName } from "../src/constant/role";
import { recruiterWithCompany, resetDb, signedInAs } from "./helpers";

type Job = {
  id: string;
  status: string;
  title: string;
  minYears: number | null;
  salaryMin: number | null;
  publishedAt: string | null;
  closedAt: string | null;
  company: { name: string; slug: string };
  skills: { slug: string; name: string; isRequired: boolean; minYears: number | null }[];
};
const jobOf = (res: request.Response) => (res.body as { data: { job: Job } }).data.job;
const jobsOf = (res: request.Response) => (res.body as { data: { jobs: Job[] } }).data.jobs;

const validJob = {
  title: "Senior React Developer",
  description: "Build the swipe UI.",
  employmentType: "FULL_TIME",
  workMode: "REMOTE",
  experienceLevel: "SENIOR",
  minYears: 4.5,
  salaryMin: 80_000,
  salaryMax: 120_000,
  currency: "usd",
  skills: [
    { name: "ReactJS", isRequired: true, minYears: 3 },
    { name: "TypeScript", isRequired: true },
    { name: "GraphQL", isRequired: false },
  ],
};

async function createJob(agent: TestAgent, body: object = validJob) {
  return jobOf(await agent.post("/api/jobs").send(body).expect(201));
}

beforeEach(resetDb);

describe("POST /api/jobs", () => {
  it("creates a DRAFT job with normalized skills", async () => {
    const { agent } = await recruiterWithCompany();
    const job = await createJob(agent);

    expect(job).toMatchObject({
      status: "DRAFT",
      minYears: 4.5,
      publishedAt: null,
      company: { slug: "acme" },
    });
    expect(job.skills).toEqual([
      expect.objectContaining({ slug: "react", name: "React", isRequired: true, minYears: 3 }),
      expect.objectContaining({ slug: "typescript", isRequired: true, minYears: null }),
      expect.objectContaining({ slug: "graphql", isRequired: false }),
    ]);
    const row = await prisma.job.findUniqueOrThrow({ where: { id: job.id } });
    expect(row.currency).toBe("USD");
  });

  it("keeps a skill once when it's listed twice, required if either says so", async () => {
    const { agent } = await recruiterWithCompany();
    const job = await createJob(agent, {
      ...validJob,
      skills: [
        { name: "React", isRequired: false },
        { name: "reactjs", isRequired: true },
      ],
    });
    expect(job.skills).toEqual([expect.objectContaining({ slug: "react", isRequired: true })]);
  });

  it("rejects salaryMin > salaryMax and invalid fields", async () => {
    const { agent } = await recruiterWithCompany();
    await agent
      .post("/api/jobs")
      .send({ ...validJob, salaryMin: 200_000 })
      .expect(422);
    await agent
      .post("/api/jobs")
      .send({ ...validJob, workMode: "MARS" })
      .expect(422);
    await agent
      .post("/api/jobs")
      .send({ ...validJob, currency: "dollars" })
      .expect(422);
    const res = await agent
      .post("/api/jobs")
      .send({ ...validJob, title: "" })
      .expect(422);
    // field-level issues reach the client, so forms can show them inline
    const { details } = res.body as { details: { path: string[]; message: string }[] };
    expect(details).toContainEqual(
      expect.objectContaining({ path: ["title"], message: "Title must be at least 3 characters" }),
    );
  });

  it("is for recruiters with a company only", async () => {
    const seeker = await signedInAs(SystemRoleName.JOB_SEEKER);
    await seeker.post("/api/jobs").send(validJob).expect(403);

    const noCompany = await signedInAs(SystemRoleName.RECRUITER, "new@test.dev");
    const res = await noCompany.post("/api/jobs").send(validJob).expect(403);
    expect(res.body).toEqual({ error: "Complete company setup" });
  });
});

describe("PATCH /api/jobs/:id", () => {
  it("updates fields and replaces the skill list", async () => {
    const { agent } = await recruiterWithCompany();
    const job = await createJob(agent);

    const res = await agent
      .patch(`/api/jobs/${job.id}`)
      .send({ title: "Staff React Developer", skills: [{ name: "Node.js" }] })
      .expect(200);

    expect(jobOf(res).title).toBe("Staff React Developer");
    expect(jobOf(res).skills.map((s) => s.slug)).toEqual(["nodejs"]);
    expect(jobOf(res).salaryMin).toBe(80_000); // untouched fields stay
  });

  it("checks the salary range against the current values", async () => {
    const { agent } = await recruiterWithCompany();
    const job = await createJob(agent);
    await agent.patch(`/api/jobs/${job.id}`).send({ salaryMin: 150_000 }).expect(422);
  });

  it("won't remove the last required skill from an OPEN job", async () => {
    const { agent } = await recruiterWithCompany();
    const job = await createJob(agent);
    await agent.post(`/api/jobs/${job.id}/publish`).expect(200);

    await agent
      .patch(`/api/jobs/${job.id}`)
      .send({ skills: [{ name: "GraphQL", isRequired: false }] })
      .expect(422);
  });

  it("refuses to edit a closed job", async () => {
    const { agent } = await recruiterWithCompany();
    const job = await createJob(agent);
    await agent.post(`/api/jobs/${job.id}/publish`).expect(200);
    await agent.post(`/api/jobs/${job.id}/close`).expect(200);

    await agent.patch(`/api/jobs/${job.id}`).send({ title: "Reopened?" }).expect(409);
  });
});

describe("status transitions", () => {
  it("publish → pause → publish → close, with dates", async () => {
    const { agent } = await recruiterWithCompany();
    const job = await createJob(agent);

    const published = jobOf(await agent.post(`/api/jobs/${job.id}/publish`).expect(200));
    expect(published.status).toBe("OPEN");
    expect(published.publishedAt).not.toBeNull();

    expect(jobOf(await agent.post(`/api/jobs/${job.id}/pause`).expect(200)).status).toBe("PAUSED");

    const reopened = jobOf(await agent.post(`/api/jobs/${job.id}/publish`).expect(200));
    expect(reopened.publishedAt).toBe(published.publishedAt); // first publish date is kept

    const closed = jobOf(await agent.post(`/api/jobs/${job.id}/close`).expect(200));
    expect(closed.status).toBe("CLOSED");
    expect(closed.closedAt).not.toBeNull();
  });

  it.each([
    ["DRAFT", "pause"],
    ["DRAFT", "close"],
    ["OPEN", "publish"],
    ["PAUSED", "pause"],
    ["CLOSED", "publish"],
    ["CLOSED", "pause"],
    ["CLOSED", "close"],
  ])("a %s job can't %s (409)", async (status, action) => {
    const { agent } = await recruiterWithCompany();
    const job = await createJob(agent);
    await prisma.job.update({ where: { id: job.id }, data: { status: status as "DRAFT" } });

    await agent.post(`/api/jobs/${job.id}/${action}`).expect(409);
  });

  it("can't publish without a required skill", async () => {
    const { agent } = await recruiterWithCompany();
    const job = await createJob(agent, {
      ...validJob,
      skills: [{ name: "Go", isRequired: false }],
    });

    const res = await agent.post(`/api/jobs/${job.id}/publish`).expect(422);
    expect(res.body).toEqual({ error: "A job needs at least one required skill to be published" });
  });
});

describe("ownership", () => {
  it("another company's recruiter gets 404 on every recruiter endpoint", async () => {
    const { agent: owner } = await recruiterWithCompany("owner@test.dev", "Acme");
    const { agent: other } = await recruiterWithCompany("other@test.dev", "Globex");
    const job = await createJob(owner);

    await other.patch(`/api/jobs/${job.id}`).send({ title: "Mine now" }).expect(404);
    for (const action of ["publish", "pause", "close"]) {
      await other.post(`/api/jobs/${job.id}/${action}`).expect(404);
    }
    expect(jobsOf(await other.get("/api/jobs/mine").expect(200))).toEqual([]);
  });

  it("hides DRAFT jobs from everyone outside the company", async () => {
    const { agent: owner } = await recruiterWithCompany("owner@test.dev", "Acme");
    const { agent: other } = await recruiterWithCompany("other@test.dev", "Globex");
    const seeker = await signedInAs(SystemRoleName.JOB_SEEKER, "seeker@test.dev");
    const job = await createJob(owner);

    await owner.get(`/api/jobs/${job.id}`).expect(200);
    await other.get(`/api/jobs/${job.id}`).expect(404);
    await seeker.get(`/api/jobs/${job.id}`).expect(404);

    await owner.post(`/api/jobs/${job.id}/publish`).expect(200);
    expect(jobOf(await seeker.get(`/api/jobs/${job.id}`).expect(200)).status).toBe("OPEN");
  });

  it("job seekers can't change jobs", async () => {
    const { agent: owner } = await recruiterWithCompany();
    const seeker = await signedInAs(SystemRoleName.JOB_SEEKER, "seeker@test.dev");
    const job = await createJob(owner);

    await seeker.patch(`/api/jobs/${job.id}`).send({ title: "x" }).expect(403);
    await seeker.post(`/api/jobs/${job.id}/publish`).expect(403);
  });
});

describe("GET /api/jobs/mine", () => {
  it("lists the company's jobs, newest first, filtered by status", async () => {
    const { agent } = await recruiterWithCompany();
    const first = await createJob(agent, { ...validJob, title: "First job" });
    const second = await createJob(agent, { ...validJob, title: "Second job" });
    await agent.post(`/api/jobs/${first.id}/publish`).expect(200);

    expect(jobsOf(await agent.get("/api/jobs/mine").expect(200)).map((j) => j.id)).toEqual([
      second.id,
      first.id,
    ]);
    expect(
      jobsOf(await agent.get("/api/jobs/mine?status=OPEN").expect(200)).map((j) => j.id),
    ).toEqual([first.id]);
    await agent.get("/api/jobs/mine?status=WRONG").expect(422);
  });
});

describe("GET /api/jobs/:id", () => {
  it("validates the id and needs sign-in", async () => {
    const seeker = await signedInAs(SystemRoleName.JOB_SEEKER);
    await seeker.get("/api/jobs/not-a-uuid").expect(422);
    await seeker.get("/api/jobs/0190a2b4-0000-7000-8000-000000000000").expect(404);
    await request(app).get("/api/jobs/0190a2b4-0000-7000-8000-000000000000").expect(401);
  });
});
