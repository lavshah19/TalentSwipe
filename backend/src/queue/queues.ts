import { Queue, type JobsOptions } from "bullmq";
import { logger } from "../config/logger";
import { queueConnection } from "./connection";

// Queue names and the data each job carries. Jobs carry ids only: workers re-read the
// current DB state, so a retried or duplicated job is always safe (TECHNICAL_ARCHITECTURE §4.5).
export const QUEUE = {
  resumeParse: "resume-parse",
  embed: "embed",
} as const;

export interface ResumeParseJob {
  resumeId: string;
}
export interface EmbedJob {
  kind: "candidate" | "job";
  id: string;
}

export interface QueuePayloads {
  [QUEUE.resumeParse]: ResumeParseJob;
  [QUEUE.embed]: EmbedJob;
}
export type QueueName = keyof QueuePayloads;

// Retries per queue (§4.5). Finished jobs are trimmed so Redis doesn't grow forever.
const JOB_OPTIONS: Record<QueueName, JobsOptions> = {
  [QUEUE.resumeParse]: { attempts: 3, backoff: { type: "exponential", delay: 10_000 } },
  [QUEUE.embed]: { attempts: 5, backoff: { type: "exponential", delay: 5_000 } },
};
const RETENTION: JobsOptions = {
  removeOnComplete: { age: 24 * 3600, count: 1000 },
  removeOnFail: { age: 7 * 24 * 3600 }, // keep failures a week for debugging
};

// Created on first use, so processes that never enqueue (tests, scripts) open no connections.
const queues = new Map<QueueName, Queue>();
function getQueue<N extends QueueName>(name: N): Queue<QueuePayloads[N]> {
  let queue = queues.get(name);
  if (!queue) {
    queue = new Queue(name, {
      connection: queueConnection,
      defaultJobOptions: { ...RETENTION, ...JOB_OPTIONS[name] },
    });
    queues.set(name, queue);
  }
  return queue as Queue<QueuePayloads[N]>;
}

// One job per id: adding an id that is still waiting or running adds nothing (duplicates collapse).
// A *finished* job keeps its id until it's trimmed (24h / 7 days), and BullMQ would silently
// ignore the add, so it is removed first: retrying a failed resume or re-embedding works.
// ponytail: an add while the same id is running is dropped, so an edit made mid-run can miss
// that run. Use BullMQ deduplication with `replace` if that ever shows up in practice.
async function addUnique<N extends QueueName>(name: N, data: QueuePayloads[N], jobId: string) {
  const queue: Queue = getQueue(name); // the data type is already checked by the signature
  const existing = await queue.getJob(jobId);
  const state = await existing?.getState();
  if (state === "completed" || state === "failed") await existing!.remove();
  return queue.add(name, data, { jobId });
}

// (BullMQ forbids ":" in custom ids, hence "-".)
export const enqueueResumeParse = (resumeId: string) =>
  addUnique(QUEUE.resumeParse, { resumeId }, `resume-${resumeId}`);

export const enqueueEmbed = (kind: EmbedJob["kind"], id: string) =>
  addUnique(QUEUE.embed, { kind, id }, `${kind}-${id}`);

// For callers that run after a DB commit: the user's change is already saved, so a Redis outage
// must not turn it into an error. The next edit queues it again.
export async function requestEmbed(kind: EmbedJob["kind"], id: string) {
  try {
    await enqueueEmbed(kind, id);
  } catch (err) {
    logger.error({ err, kind, id }, "Could not enqueue embed");
  }
}

export async function closeQueues() {
  await Promise.all([...queues.values()].map((q) => q.close()));
  queues.clear();
}
