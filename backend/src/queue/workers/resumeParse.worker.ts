import type { Job } from "bullmq";
import { logger } from "../../config/logger";
import type { ResumeParseJob } from "../queues";

// PDF → text → LLM → draft profile. ponytail: stub until T12 builds the LangGraph pipeline;
// resumes uploaded before then stay UPLOADED (re-enqueue them once T12 lands).
export function processResumeParse(job: Job<ResumeParseJob>): Promise<void> {
  logger.info(
    { jobId: job.id, resumeId: job.data.resumeId },
    "resume-parse received (pipeline arrives in T12)",
  );
  return Promise.resolve();
}
