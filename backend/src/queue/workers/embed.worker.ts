import type { Job } from "bullmq";
import { logger } from "../../config/logger";
import type { EmbedJob } from "../queues";

// Builds the embedding text for a candidate or job and stores the vector.
// ponytail: stub until T14.
export function processEmbed(job: Job<EmbedJob>): Promise<void> {
  logger.info({ jobId: job.id, ...job.data }, "embed received (embeddings arrive in T14)");
  return Promise.resolve();
}
