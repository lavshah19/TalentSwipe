import { prisma } from "../../../lib/prisma.js";
import type { JobStatus, Prisma } from "../../../generated/prisma/client.js";

// Everything a job response needs, in one query.
export const jobInclude = {
  skills: {
    select: {
      isRequired: true,
      minYears: true,
      skill: { select: { id: true, name: true, slug: true } },
    },
    orderBy: [{ isRequired: "desc" }, { skill: { name: "asc" } }],
  },
  company: { select: { name: true, slug: true, logoKey: true } },
} as const satisfies Prisma.JobInclude;

export type JobWithRelations = Prisma.JobGetPayload<{ include: typeof jobInclude }>;

export interface JobSkillRow {
  skillId: string;
  isRequired: boolean;
  minYears?: number | null;
}

const notDeleted = { deletedAt: null };

export class JobRepository {
  static async create(data: Prisma.JobUncheckedCreateInput, skills: JobSkillRow[]) {
    return prisma.job.create({
      data: { ...data, skills: { create: skills } },
      include: jobInclude,
    });
  }

  // Scoped by company: another company's job id simply isn't found.
  static async findOwned(id: string, companyId: string) {
    return prisma.job.findFirst({ where: { id, companyId, ...notDeleted }, include: jobInclude });
  }

  static async findById(id: string) {
    return prisma.job.findFirst({ where: { id, ...notDeleted }, include: jobInclude });
  }

  static async listByCompany(companyId: string, status?: JobStatus) {
    return prisma.job.findMany({
      where: { companyId, ...notDeleted, ...(status && { status }) },
      include: jobInclude,
      orderBy: { createdAt: "desc" },
    });
  }

  // skills given = replace the whole list. One nested write, so it's one transaction.
  static async update(id: string, data: Prisma.JobUncheckedUpdateInput, skills?: JobSkillRow[]) {
    return prisma.job.update({
      where: { id },
      data: { ...data, ...(skills && { skills: { deleteMany: {}, create: skills } }) },
      include: jobInclude,
    });
  }

  // Compare-and-set: only changes the status if it's still one of `from`. Returns false if
  // the job is missing, not this company's, or was already moved by someone else.
  static async transition(
    id: string,
    companyId: string,
    from: JobStatus[],
    data: Prisma.JobUpdateManyMutationInput,
  ) {
    const { count } = await prisma.job.updateMany({
      where: { id, companyId, ...notDeleted, status: { in: from } },
      data,
    });
    return count === 1;
  }
}
