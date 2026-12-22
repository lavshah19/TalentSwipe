import createHttpError from "http-errors";
import type { CandidateEmbedSource } from "../../../ai/embedText.js";
import { requestEmbed } from "../../../queue/queues.js";
import { CandidateRepository } from "../repository/candidate.repository.js";
import { toCandidateProfileResponse } from "../utils/toCandidateProfileResponse.js";
import type { UpdateCandidateProfileInput } from "../validator/candidate.validator.js";

// Profile fields that are part of the embedding text (ai/embedText.ts): editing one re-embeds.
const EMBEDDED_FIELDS = ["headline", "summary", "experienceLevel"] as const;

const notACandidate = () => createHttpError(404, "Candidate profile not found");

export class CandidateService {
  // Ownership helper for the candidate side (resumes, swipes, matches): scope queries by it.
  // Job seekers get an empty profile at sign-up (T02), so a missing one means "not a candidate".
  static async getCandidateId(userId: string): Promise<string> {
    const candidate = await CandidateRepository.findIdByUserId(userId);
    if (!candidate) throw notACandidate();
    return candidate.id;
  }

  // null = this user isn't a job seeker (recruiters have no candidate profile).
  static async findCandidateId(userId: string): Promise<string | null> {
    return (await CandidateRepository.findIdByUserId(userId))?.id ?? null;
  }

  // The candidate a recruiter swipes on: must exist and be open to work.
  static async getSwipeableCandidate(candidateId: string) {
    const candidate = await CandidateRepository.findSwipeInfo(candidateId);
    if (!candidate) throw notACandidate();
    if (!candidate.openToWork) throw createHttpError(409, "This candidate isn't open to work");
    return candidate;
  }

  static async getMyProfile(userId: string) {
    const profile = await CandidateRepository.findProfileByUserId(userId);
    if (!profile) throw notACandidate();
    return toCandidateProfileResponse(profile);
  }

  static async updateMyProfile(userId: string, input: UpdateCandidateProfileInput) {
    const candidateId = await CandidateService.getCandidateId(userId); // 404, not a Prisma error
    const profile = await CandidateRepository.updateByUserId(userId, input);
    if (EMBEDDED_FIELDS.some((field) => field in input))
      await requestEmbed("candidate", candidateId);
    return toCandidateProfileResponse(profile);
  }

  // For the embed worker. null = the candidate no longer exists.
  static async findForEmbedding(candidateId: string): Promise<CandidateEmbedSource | null> {
    const c = await CandidateRepository.findForEmbedding(candidateId);
    if (!c) return null;
    return {
      ...c,
      yearsOfExperience: c.yearsOfExperience === null ? null : Number(c.yearsOfExperience),
      skills: c.skills.map((s) => s.skill.name),
    };
  }
}
