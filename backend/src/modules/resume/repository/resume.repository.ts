import { prisma } from "../../../lib/prisma.js";
import { Prisma } from "../../../generated/prisma/client.js";

// What the candidate sees about an upload. rawText/parsedData stay server-side.
export const resumeSummarySelect = {
  id: true,
  fileName: true,
  sizeBytes: true,
  status: true,
  error: true,
  createdAt: true,
  processedAt: true,
} as const;

export interface NewResume {
  candidateId: string;
  s3Key: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  checksum: string;
}

export class ResumeRepository {
  static async create(data: NewResume) {
    return prisma.resume.create({ data, select: resumeSummarySelect });
  }

  static async listByCandidate(candidateId: string) {
    return prisma.resume.findMany({
      where: { candidateId },
      select: resumeSummarySelect,
      orderBy: { createdAt: "desc" },
    });
  }

  // ---- used by the resume-parse worker ----

  static async findForProcessing(id: string) {
    return prisma.resume.findUnique({
      where: { id },
      select: {
        id: true,
        status: true,
        s3Key: true,
        checksum: true,
        candidateId: true,
        candidate: { select: { userId: true } },
      },
    });
  }

  static async markProcessing(id: string) {
    await prisma.resume.update({
      where: { id },
      data: { status: "PROCESSING", attempts: { increment: 1 }, error: null },
    });
  }

  // An earlier upload of the very same file by the same candidate that was already parsed.
  static async findParsedDuplicate(candidateId: string, checksum: string, excludeId: string) {
    return prisma.resume.findFirst({
      where: {
        candidateId,
        checksum,
        id: { not: excludeId },
        status: "PROCESSED",
        parsedData: { not: Prisma.DbNull },
      },
      select: { rawText: true, parsedData: true },
      orderBy: { processedAt: "desc" },
    });
  }

  static async saveDraft(id: string, rawText: string | null, parsedData: Prisma.InputJsonValue) {
    await prisma.resume.update({
      where: { id },
      data: { status: "PROCESSED", rawText, parsedData, processedAt: new Date(), error: null },
    });
  }

  static async markFailed(id: string, error: string) {
    await prisma.resume.update({ where: { id }, data: { status: "FAILED", error } });
  }

  static async findDraft(id: string, candidateId: string) {
    return prisma.resume.findFirst({
      where: { id, candidateId },
      select: { status: true, parsedData: true },
    });
  }

  static async resetForRetry(id: string) {
    return prisma.resume.update({
      where: { id },
      data: { status: "UPLOADED", error: null },
      select: resumeSummarySelect,
    });
  }

  // Scoped by candidate: someone else's resume id simply isn't found.
  static async findOwned(id: string, candidateId: string) {
    return prisma.resume.findFirst({
      where: { id, candidateId },
      select: { ...resumeSummarySelect, s3Key: true },
    });
  }
}
