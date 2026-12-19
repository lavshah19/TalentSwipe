import { randomUUID } from "node:crypto";
import createHttpError from "http-errors";
import { logger } from "../../../config/logger.js";
import { presignDownload, putObject } from "../../../lib/s3.js";
import { enqueueResumeParse } from "../../../queue/queues.js";
import { CandidateService } from "../../candidate/services/candidate.service.js";
import { RESUME_DOWNLOAD_TTL_SECONDS } from "../constant/resumeLimits.js";
import { ResumeRepository } from "../repository/resume.repository.js";
import { cleanFileName, isPdf, sha256 } from "../utils/pdf.js";

const PDF_MIME = "application/pdf";

export class ResumeService {
  static async upload(userId: string, file: Express.Multer.File) {
    const candidateId = await CandidateService.getCandidateId(userId);
    if (!isPdf(file.buffer)) throw createHttpError(400, "Only PDF files are accepted");

    const s3Key = `resumes/${candidateId}/${randomUUID()}.pdf`;
    // S3 first, then the row: a row never points at a missing file.
    // ponytail: if the insert fails, the object is orphaned. Harmless at this size; a bucket
    // lifecycle rule or cleanup job can sweep them if it ever matters.
    await putObject(s3Key, file.buffer, PDF_MIME);
    const resume = await ResumeRepository.create({
      candidateId,
      s3Key,
      fileName: cleanFileName(file.originalname),
      mimeType: PDF_MIME,
      sizeBytes: file.size,
      checksum: sha256(file.buffer), // T12 reuses parsedData of an identical earlier upload
    });

    // After the commit, never inside it (§3.3). If Redis is down the upload still succeeds and the
    // resume stays UPLOADED. ponytail: a "retry processing" endpoint re-enqueues it (T13).
    try {
      await enqueueResumeParse(resume.id);
    } catch (err) {
      logger.error({ err, resumeId: resume.id }, "Could not enqueue resume-parse");
    }
    return resume;
  }

  static async listMine(userId: string) {
    return ResumeRepository.listByCandidate(await CandidateService.getCandidateId(userId));
  }

  static async getMine(userId: string, resumeId: string) {
    const { s3Key: _key, ...resume } = await ResumeService.findOwnedOrThrow(userId, resumeId);
    return resume;
  }

  // ponytail: owner only for now; recruiters with a match get access in T18.
  static async getDownloadUrl(userId: string, resumeId: string) {
    const resume = await ResumeService.findOwnedOrThrow(userId, resumeId);
    const url = await presignDownload(resume.s3Key, resume.fileName, RESUME_DOWNLOAD_TTL_SECONDS);
    return { url, expiresAt: new Date(Date.now() + RESUME_DOWNLOAD_TTL_SECONDS * 1000) };
  }

  private static async findOwnedOrThrow(userId: string, resumeId: string) {
    const candidateId = await CandidateService.getCandidateId(userId);
    const resume = await ResumeRepository.findOwned(resumeId, candidateId);
    if (!resume) throw createHttpError(404, "Resume not found");
    return resume;
  }
}
