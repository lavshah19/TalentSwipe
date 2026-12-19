import { Worker, type Job } from "bullmq";
import { logger } from "../config/logger";
import { queueConnection } from "./connection";
import { QUEUE, type QueueName, type QueuePayloads } from "./queues";
import { processEmbed } from "./workers/embed.worker";
import { processResumeParse } from "./workers/resumeParse.worker";

// Concurrency per queue (§4.5): LLM calls are slow and cost money, embeddings are cheap.
const PROCESSORS: {
  [N in QueueName]: {
    process: (job: Job<QueuePayloads[N]>) => Promise<unknown>;
    concurrency: number;
  };
} = {
  [QUEUE.resumeParse]: { process: processResumeParse, concurrency: 2 },
  [QUEUE.embed]: { process: processEmbed, concurrency: 5 },
};

export function startWorkers(): Worker[] {
  return (Object.keys(PROCESSORS) as QueueName[]).map((name) => {
    const { process, concurrency } = PROCESSORS[name];
    const worker = new Worker(name, process as (job: Job) => Promise<unknown>, {
      connection: queueConnection,
      concurrency,
    });
    worker.on("failed", (job, err) =>
      logger.warn({ queue: name, jobId: job?.id, attempt: job?.attemptsMade, err }, "job failed"),
    );
    worker.on("error", (err) => logger.error({ queue: name, err }, "worker error"));
    return worker;
  });
}
