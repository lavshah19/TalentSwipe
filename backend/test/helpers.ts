import type { Queue } from "bullmq";
import type TestAgent from "supertest/lib/agent";
import request from "supertest";
import { afterAll } from "vitest";
import app from "../src/app";
import { prisma } from "../src/lib/prisma";
import redis from "../src/config/redis";
import { closeQueues } from "../src/queue/queues";
import type { SignupRole } from "../src/modules/auth/validator/auth.validator";
import { SystemRoleName } from "../src/constant/role";
import { CandidateService } from "../src/modules/candidate/services/candidate.service";
import { SkillService } from "../src/modules/skill/services/skill.service";

export const PASSWORD = "Password123!";

// Wipes all data except roles (seeded once in global-setup). CASCADE follows every FK,
// so users/companies/skills reach profiles, jobs, swipes, matches, messages and embeddings.
export async function resetDb() {
  await prisma.$executeRawUnsafe("TRUNCATE users, companies, skills CASCADE");
  await redis.flushdb();
}

// Registers a user and returns an agent that carries their auth cookies.
export async function signedInAs(role: SignupRole, email = `${role.toLowerCase()}@test.dev`) {
  const agent = request.agent(app);
  await agent
    .post("/api/auth/register")
    .send({ email, password: PASSWORD, fullName: "Test User", role })
    .expect(201);
  return agent;
}

export const userIdOf = async (email: string) =>
  (await prisma.user.findUniqueOrThrow({ where: { email }, select: { id: true } })).id;

// A recruiter who has created a company (and is its admin). Returns their agent and the company.
export async function recruiterWithCompany(email = "admin@test.dev", name = "Acme") {
  const agent = await signedInAs(SystemRoleName.RECRUITER, email);
  const res = await agent.post("/api/companies").send({ name }).expect(201);
  const { company } = (
    res.body as { data: { company: { id: string; name: string; slug: string } } }
  ).data;
  return { agent, company };
}

// A published (OPEN) job of the recruiter's company. `skills` are all required.
export async function openJob(
  recruiter: TestAgent,
  title: string,
  skills: string[],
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
  return id;
}

// A job seeker with a confirmed profile (the rows confirm would write): skills + active resume.
export async function confirmedCandidate(email: string, skills: string[], openToWork = true) {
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
  return { agent, id };
}

// Polls a BullMQ job until it reaches `state` (e.g. "completed", "failed").
export async function waitForJobState(
  queue: Queue,
  jobId: string,
  state: string,
  timeoutMs = 8000,
) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const job = await queue.getJob(jobId);
    if ((await job?.getState()) === state) return job!;
    await new Promise((r) => setTimeout(r, 25));
  }
  throw new Error(`job ${jobId} never reached "${state}"`);
}

afterAll(async () => {
  await closeQueues();
  await prisma.$disconnect();
  await redis.quit();
});
