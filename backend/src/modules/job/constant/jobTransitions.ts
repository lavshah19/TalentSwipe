import { JobStatus } from "../../../generated/prisma/client.js";

export type JobAction = "publish" | "pause" | "close";

// The only status changes a job can make. Anything else → 409.
// publish also re-opens a paused job; a closed job stays closed.
export const JOB_TRANSITIONS: Record<JobAction, { from: JobStatus[]; to: JobStatus }> = {
  publish: { from: [JobStatus.DRAFT, JobStatus.PAUSED], to: JobStatus.OPEN },
  pause: { from: [JobStatus.OPEN], to: JobStatus.PAUSED },
  close: { from: [JobStatus.OPEN, JobStatus.PAUSED], to: JobStatus.CLOSED },
};
