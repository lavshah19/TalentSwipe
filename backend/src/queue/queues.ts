import { Queue, type JobsOptions } from "bullmq";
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

// The jobId dedupes: enqueuing the same resume twice while one is waiting adds nothing.
// (BullMQ forbids ":" in custom ids, hence "-".)
export const enqueueResumeParse = (resumeId: string) =>
  getQueue(QUEUE.resumeParse).add("parse", { resumeId }, { jobId: `resume-${resumeId}` });

export const enqueueEmbed = (kind: EmbedJob["kind"], id: string) =>
  getQueue(QUEUE.embed).add("embed", { kind, id }, { jobId: `${kind}-${id}` });

export async function closeQueues() {
  await Promise.all([...queues.values()].map((q) => q.close()));
  queues.clear();
}
