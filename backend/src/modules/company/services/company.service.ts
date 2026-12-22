import createHttpError from "http-errors";
import { Prisma } from "../../../generated/prisma/client.js";
import { slugify, withRandomSuffix } from "../../../utils/slug.js";
import { CompanyRepository } from "../repository/company.repository.js";
import type { RecruiterContext } from "../types/index.js";
import type { CreateCompanyInput, UpdateCompanyInput } from "../validator/company.validator.js";

export class CompanyService {
  // Ownership helper for every recruiter-side module (jobs, matches, ...): scope queries by
  // ctx.companyId. A recruiter has no profile until they create a company (or join one, T25).
  static async getRecruiterContext(userId: string): Promise<RecruiterContext> {
    const ctx = await CompanyService.findRecruiterContext(userId);
    if (!ctx) throw createHttpError(403, "Complete company setup");
    return ctx;
  }

  // Same, but null instead of 403: for endpoints anyone may call that show owners more.
  static async findRecruiterContext(userId: string): Promise<RecruiterContext | null> {
    const recruiter = await CompanyRepository.findRecruiterByUserId(userId);
    if (!recruiter) return null;
    return {
      recruiterId: recruiter.id,
      companyId: recruiter.companyId,
      isCompanyAdmin: recruiter.isCompanyAdmin,
    };
  }

  // Everyone who works a company's jobs: they all get its match/message notifications.
  static async listRecruiterUserIds(companyId: string) {
    return CompanyRepository.listRecruiterUserIds(companyId);
  }

  static async create(userId: string, input: CreateCompanyInput) {
    if (await CompanyRepository.findRecruiterByUserId(userId)) {
      throw createHttpError(409, "You already belong to a company");
    }

    try {
      return await CompanyRepository.createWithAdmin(userId, await uniqueSlug(input.name), input);
    } catch (err) {
      // ponytail: only reachable when two requests race (same user, or same slug at the same
      // moment). The caller can simply retry; add a slug retry loop if it ever shows up in logs.
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
        throw createHttpError(409, "Company could not be created, please try again");
      }
      throw err;
    }
  }

  static async getMine(userId: string) {
    const ctx = await CompanyService.getRecruiterContext(userId);
    const company = await CompanyRepository.findById(ctx.companyId);
    if (!company) throw createHttpError(404, "Company not found");
    return { company, isCompanyAdmin: ctx.isCompanyAdmin };
  }

  static async updateMine(userId: string, input: UpdateCompanyInput) {
    const { company, isCompanyAdmin } = await CompanyService.getMine(userId);
    if (!isCompanyAdmin) throw createHttpError(403, "Only company admins can edit the company");
    return CompanyRepository.update(company.id, input);
  }

  static async getPublic(slug: string) {
    const company = await CompanyRepository.findPublicBySlug(slug);
    if (!company) throw createHttpError(404, "Company not found");
    return company;
  }
}

// Would clash with GET /companies/me.
const RESERVED_SLUGS = new Set(["me"]);

// "acme", or "acme-3f9c1a" if "acme" is taken. The slug never changes on rename (links stay valid).
async function uniqueSlug(name: string) {
  const base = slugify(name);
  let slug = base;
  while (RESERVED_SLUGS.has(slug) || (await CompanyRepository.isSlugTaken(slug))) {
    slug = withRandomSuffix(base);
  }
  return slug;
}
