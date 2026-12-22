import { prisma } from "../../../lib/prisma.js";
import type { Prisma } from "../../../generated/prisma/client.js";
import type { ConfirmedProfileData } from "../utils/toConfirmedProfileData.js";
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

  static async findSwipeInfo(id: string) {
    return prisma.candidateProfile.findUnique({
      where: { id },
      select: { id: true, userId: true, openToWork: true },
    });
  }

  static async findForEmbedding(id: string) {
    return prisma.candidateProfile.findUnique({
      where: { id },
      select: {
        headline: true,
        summary: true,
        experienceLevel: true,
        yearsOfExperience: true,
        skills: { select: { skill: { select: { name: true } } } },
        experiences: {
          select: { title: true, company: true },
          orderBy: [{ endDate: { sort: "desc", nulls: "first" } }, { startDate: "desc" }],
        },
      },
    });
  }

  static async findProfileByUserId(userId: string) {
    return prisma.candidateProfile.findUnique({
      where: { userId },
      include: candidateProfileInclude,
    });
  }

  // All or nothing: a failure anywhere leaves the previous profile exactly as it was.
  static async replaceConfirmedProfile(candidateId: string, data: ConfirmedProfileData) {
    const withCandidate = <T>(rows: T[]) => rows.map((row) => ({ ...row, candidateId }));
    await prisma.$transaction(async (tx) => {
      const where = { candidateId };
      await tx.candidateSkill.deleteMany({ where });
      await tx.workExperience.deleteMany({ where });
      await tx.education.deleteMany({ where });
      await tx.candidateSkill.createMany({ data: withCandidate(data.skills) });
      await tx.workExperience.createMany({ data: withCandidate(data.experiences) });
      await tx.education.createMany({ data: withCandidate(data.educations) });
      await tx.candidateProfile.update({ where: { id: candidateId }, data: data.profile });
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
