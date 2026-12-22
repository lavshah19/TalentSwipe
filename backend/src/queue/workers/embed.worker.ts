import type { Job } from "bullmq";
import { logger } from "../../config/logger";
import { EmbeddingService } from "../../modules/embedding/services/embedding.service";
import type { EmbedJob } from "../queues";

// Candidate or job → text → vector → ai.*_embeddings. Errors are rethrown so BullMQ retries
// (5 attempts, §4.5); nothing user-facing depends on one run.
export async function processEmbed(job: Job<EmbedJob>) {
  const { kind, id } = job.data;
  const result = await EmbeddingService.embed(kind, id);
  logger.debug({ kind, id, result }, "embed done");
}
