import { Queue, type Worker } from "bullmq";
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SystemRoleName } from "../src/constant/role";
import { queueConnection } from "../src/queue/connection";
import { QUEUE, enqueueEmbed, enqueueResumeParse } from "../src/queue/queues";
import { startWorkers } from "../src/queue/startWorkers";
import { processResumeParse } from "../src/queue/workers/resumeParse.worker";
import { resetDb, signedInAs } from "./helpers";

// Swap the stub for a slow fake, to see what the worker does while a job is running.
vi.mock("../src/queue/workers/resumeParse.worker", () => ({ processResumeParse: vi.fn() }));
const slowParse = vi.mocked(processResumeParse);

const resumeQueue = new Queue(QUEUE.resumeParse, { connection: queueConnection });
let workers: Worker[] = [];

async function waitForState(jobId: string, state: string, timeoutMs = 5000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const job = await resumeQueue.getJob(jobId);
    if ((await job?.getState()) === state) return;
    await new Promise((r) => setTimeout(r, 25));
  }
  throw new Error(`job ${jobId} never reached "${state}"`);
}

beforeEach(async () => {
  await resetDb();
  slowParse.mockReset().mockResolvedValue(undefined);
});
afterEach(async () => {
  await Promise.all(workers.map((w) => w.close(true)));
  workers = [];
});
afterAll(() => resumeQueue.close());

describe("enqueueing", () => {
  it("uploading a resume enqueues one resume-parse job", async () => {
    const agent = await signedInAs(SystemRoleName.JOB_SEEKER);
    const res = await agent
      .post("/api/candidates/me/resumes")
      .attach("file", Buffer.from("%PDF-1.7\n%%EOF"), "cv.pdf")
      .expect(201);
    const { id } = (res.body as { data: { resume: { id: string } } }).data.resume;

    const job = await resumeQueue.getJob(`resume-${id}`);
    expect(job?.data).toEqual({ resumeId: id });
    expect(job?.opts.attempts).toBe(3);
  });

  it("dedupes: the same resume enqueued twice is one job", async () => {
    await enqueueResumeParse("same-id");
    await enqueueResumeParse("same-id");
    expect(await resumeQueue.getJobCountByTypes("waiting")).toBe(1);
  });

  it("embed jobs get their own ids per kind", async () => {
    const job = await enqueueEmbed("job", "abc");
    expect(job.id).toBe("job-abc");
  });
});

describe("workers", () => {
  it("process an enqueued job", async () => {
    workers = startWorkers();
    await enqueueResumeParse("r1");

    await waitForState("resume-r1", "completed");
    // BullMQ also passes a lock token and an abort signal; only the job matters here
    expect(slowParse.mock.calls[0][0].data).toEqual({ resumeId: "r1" });
  });

  it("finish the running job before closing (graceful shutdown)", async () => {
    let finished = false;
    slowParse.mockImplementation(async () => {
      await new Promise((r) => setTimeout(r, 500));
      finished = true;
    });
    workers = startWorkers();
    await enqueueResumeParse("r2");
    await waitForState("resume-r2", "active");

    await Promise.all(workers.map((w) => w.close())); // what worker.ts does on SIGTERM
    expect(finished).toBe(true);
    expect(await (await resumeQueue.getJob("resume-r2"))?.getState()).toBe("completed");
  });
});
