import { prisma } from "../../../lib/prisma.js";
import type { Prisma } from "../../../generated/prisma/client.js";
import type { UpdateCandidateProfileInput } from "../validator/candidate.validator.js";

const resumeSummarySelect = {
  id: true,
  fileName: true,
  status: true,
  error: true,
  createdAt: true,
  processedAt: true,
} as const;

// Everything the profile page needs, in one query.
export const candidateProfileInclude = {
  skills: {
    select: {
      yearsOfExperience: true,
      source: true,
      skill: { select: { id: true, name: true, slug: true } },
    },
    orderBy: { skill: { name: "asc" } },
  },
  experiences: { orderBy: [{ endDate: { sort: "desc", nulls: "first" } }, { startDate: "desc" }] },
  educations: { orderBy: [{ endDate: { sort: "desc", nulls: "first" } }, { startDate: "desc" }] },
  activeResume: { select: resumeSummarySelect },
  // The newest upload, whatever its status: drives the "Processing…" / "Failed" UI.
  resumes: { select: resumeSummarySelect, orderBy: { createdAt: "desc" }, take: 1 },
} as const satisfies Prisma.CandidateProfileInclude;

export type CandidateProfileWithRelations = Prisma.CandidateProfileGetPayload<{
  include: typeof candidateProfileInclude;
}>;

export class CandidateRepository {
  static async findIdByUserId(userId: string) {
    return prisma.candidateProfile.findUnique({ where: { userId }, select: { id: true } });
  }

  static async findProfileByUserId(userId: string) {
    return prisma.candidateProfile.findUnique({
      where: { userId },
      include: candidateProfileInclude,
    });
  }

  static async updateByUserId(userId: string, data: UpdateCandidateProfileInput) {
    return prisma.candidateProfile.update({
      where: { userId },
      data,
      include: candidateProfileInclude,
    });
  }
}
