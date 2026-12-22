import { UnrecoverableError, type Job } from "bullmq";
import { logger } from "../../config/logger";
import { runResumePipeline } from "../../ai/resume/resumeGraph";
import { RESUME_MESSAGES } from "../../modules/resume/constant/resumeMessages";
import { ResumeProcessingService } from "../../modules/resume/services/resumeProcessing.service";
import type { ResumeParseJob } from "../queues";

// PDF → text → LLM → draft profile (ai/resume/resumeGraph.ts).
// Errors are rethrown so BullMQ retries (3 attempts, §4.5). On the last attempt the resume is
// marked FAILED with a friendly message; the real error stays in the logs and BullMQ.
export async function processResumeParse(job: Job<ResumeParseJob>) {
  const { resumeId } = job.data;
  try {
    await runResumePipeline(resumeId);
  } catch (err) {
    const isLastAttempt = job.attemptsMade + 1 >= (job.opts.attempts ?? 1);
    // UnrecoverableError: the pipeline already marked it FAILED with a specific reason
    if (isLastAttempt && !(err instanceof UnrecoverableError)) {
      logger.error({ err, resumeId, attempts: job.attemptsMade + 1 }, "resume-parse gave up");
      await ResumeProcessingService.fail(resumeId, RESUME_MESSAGES.failed);
    }
    throw err;
  }
}
