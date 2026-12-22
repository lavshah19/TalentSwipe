import type { Queue } from "bullmq";
import request from "supertest";
import { afterAll } from "vitest";
import app from "../src/app";
import { prisma } from "../src/lib/prisma";
import redis from "../src/config/redis";
import { closeQueues } from "../src/queue/queues";
import type { SignupRole } from "../src/modules/auth/validator/auth.validator";
import { SystemRoleName } from "../src/constant/role";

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
