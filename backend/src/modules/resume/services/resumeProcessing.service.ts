import { NotificationType, ResumeStatus, type Prisma } from "../../../generated/prisma/client.js";
import { getObjectBytes } from "../../../lib/s3.js";
import { NotificationService } from "../../notification/services/notification.service.js";
import { RESUME_MESSAGES } from "../constant/resumeMessages.js";
import { ResumeRepository } from "../repository/resume.repository.js";
import { extractPdfText } from "../utils/pdf.js";

export interface ResumeForProcessing {
  id: string;
  candidateId: string;
  userId: string;
  s3Key: string;
  checksum: string | null;
}

// The database/storage steps of the resume-parse pipeline (ai/resume/resumeGraph.ts runs them).
export class ResumeProcessingService {
  // Marks the resume PROCESSING. null = nothing to do: deleted, or already processed by an
  // earlier run of the same job (jobs are safe to run twice).
  static async start(resumeId: string): Promise<ResumeForProcessing | null> {
    const resume = await ResumeRepository.findForProcessing(resumeId);
    if (!resume || resume.status === ResumeStatus.PROCESSED) return null;

    await ResumeRepository.markProcessing(resumeId);
    const { candidate, status: _status, ...rest } = resume;
    return { ...rest, userId: candidate.userId };
  }

  static async readText(resume: ResumeForProcessing) {
    return extractPdfText(await getObjectBytes(resume.s3Key));
  }

  static async findParsedDuplicate(resume: ResumeForProcessing) {
    if (!resume.checksum) return null;
    return ResumeRepository.findParsedDuplicate(resume.candidateId, resume.checksum, resume.id);
  }

  static async saveDraft(
    resume: ResumeForProcessing,
    rawText: string | null,
    draft: Prisma.InputJsonObject,
  ) {
    await ResumeRepository.saveDraft(resume.id, rawText, draft);
    await NotificationService.create(resume.userId, NotificationType.RESUME_PROCESSED, {
      title: RESUME_MESSAGES.readyTitle,
      body: RESUME_MESSAGES.readyBody,
      resumeId: resume.id,
    });
  }

  // Final failure: the candidate sees `message` and gets a notification.
  static async fail(resumeId: string, message: string) {
    const resume = await ResumeRepository.findForProcessing(resumeId);
    if (!resume) return;
    await ResumeRepository.markFailed(resumeId, message);
    await NotificationService.create(resume.candidate.userId, NotificationType.RESUME_FAILED, {
      title: RESUME_MESSAGES.failedTitle,
      body: message,
      resumeId,
    });
  }
}
