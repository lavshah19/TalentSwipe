import createHttpError from "http-errors";
import { prisma } from "../lib/prisma";

// Ownership layer on top of RBAC: authorize() says "recruiters may edit jobs", these say
// "this recruiter's company" / "this candidate". Services scope every query by what they return
// (WHERE companyId = ctx.companyId) and answer 404 for other people's resources.

export interface RecruiterContext {
  recruiterId: string;
  companyId: string;
  isCompanyAdmin: boolean;
}

// A recruiter has no profile until they create or join a company (T06/T25).
export async function getRecruiterContext(userId: string): Promise<RecruiterContext> {
  const recruiter = await prisma.recruiterProfile.findUnique({
    where: { userId },
    select: { id: true, companyId: true, isCompanyAdmin: true },
  });
  if (!recruiter) throw createHttpError(403, "Complete company setup");
  return {
    recruiterId: recruiter.id,
    companyId: recruiter.companyId,
    isCompanyAdmin: recruiter.isCompanyAdmin,
  };
}

// Job seekers get an empty profile at sign-up (T02), so a missing one means "not a candidate".
export async function getCandidateId(userId: string): Promise<string> {
  const candidate = await prisma.candidateProfile.findUnique({
    where: { userId },
    select: { id: true },
  });
  if (!candidate) throw createHttpError(404, "Candidate profile not found");
  return candidate.id;
}
