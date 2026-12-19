import createHttpError from "http-errors";
import { CandidateRepository } from "../repository/candidate.repository.js";
import { toCandidateProfileResponse } from "../utils/toCandidateProfileResponse.js";
import type { UpdateCandidateProfileInput } from "../validator/candidate.validator.js";

const notACandidate = () => createHttpError(404, "Candidate profile not found");

export class CandidateService {
  // Ownership helper for the candidate side (resumes, swipes, matches): scope queries by it.
  // Job seekers get an empty profile at sign-up (T02), so a missing one means "not a candidate".
  static async getCandidateId(userId: string): Promise<string> {
    const candidate = await CandidateRepository.findIdByUserId(userId);
    if (!candidate) throw notACandidate();
    return candidate.id;
  }

  static async getMyProfile(userId: string) {
    const profile = await CandidateRepository.findProfileByUserId(userId);
    if (!profile) throw notACandidate();
    return toCandidateProfileResponse(profile);
  }

  static async updateMyProfile(userId: string, input: UpdateCandidateProfileInput) {
    await CandidateService.getCandidateId(userId); // 404 instead of a Prisma "record not found"
    // ponytail: headline/summary feed the embedding; enqueue embed:candidate here in T14.
    return toCandidateProfileResponse(await CandidateRepository.updateByUserId(userId, input));
  }
}
