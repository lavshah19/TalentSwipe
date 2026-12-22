import { prisma } from "../../../lib/prisma.js";
import type { CreateCompanyInput, UpdateCompanyInput } from "../validator/company.validator.js";

// Fields anyone may see (job cards, company page). No ids of recruiters, no deletedAt.
const publicCompanySelect = {
  name: true,
  slug: true,
  description: true,
  website: true,
  logoKey: true,
  industry: true,
  size: true,
  location: true,
} as const;

const notDeleted = { deletedAt: null };

export class CompanyRepository {
  static async findRecruiterByUserId(userId: string) {
    return prisma.recruiterProfile.findUnique({
      where: { userId },
      select: { id: true, companyId: true, isCompanyAdmin: true },
    });
  }

  static async listRecruiterUserIds(companyId: string) {
    const rows = await prisma.recruiterProfile.findMany({
      where: { companyId },
      select: { userId: true },
    });
    return rows.map((row) => row.userId);
  }

  static async findById(id: string) {
    return prisma.company.findFirst({ where: { id, ...notDeleted } });
  }

  static async findPublicBySlug(slug: string) {
    return prisma.company.findFirst({
      where: { slug, ...notDeleted },
      select: publicCompanySelect,
    });
  }

  // Deleted companies count too: their slug is still taken by the unique index.
  static async isSlugTaken(slug: string) {
    return (await prisma.company.count({ where: { slug } })) > 0;
  }

  // Nested create = one transaction: a company never exists without its first admin.
  static async createWithAdmin(userId: string, slug: string, data: CreateCompanyInput) {
    return prisma.company.create({
      data: { ...data, slug, recruiters: { create: { userId, isCompanyAdmin: true } } },
    });
  }

  static async update(id: string, data: UpdateCompanyInput) {
    return prisma.company.update({ where: { id }, data });
  }
}
