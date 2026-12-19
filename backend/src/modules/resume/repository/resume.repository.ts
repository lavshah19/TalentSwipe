import { prisma } from "../../../lib/prisma.js";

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

  // Scoped by candidate: someone else's resume id simply isn't found.
  static async findOwned(id: string, candidateId: string) {
    return prisma.resume.findFirst({
      where: { id, candidateId },
      select: { ...resumeSummarySelect, s3Key: true },
    });
  }
}
