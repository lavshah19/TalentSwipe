import createHttpError from "http-errors";
import { prisma } from "../lib/prisma";

// Ownership for the candidate side. The recruiter side is CompanyService.getRecruiterContext.
// ponytail: lives here until the candidate module exists; moves to CandidateService in T09.

// Job seekers get an empty profile at sign-up (T02), so a missing one means "not a candidate".
export async function getCandidateId(userId: string): Promise<string> {
  const candidate = await prisma.candidateProfile.findUnique({
    where: { userId },
    select: { id: true },
  });
  if (!candidate) throw createHttpError(404, "Candidate profile not found");
  return candidate.id;
}
