import type { CandidateProfileWithRelations } from "../repository/candidate.repository.js";

const toNumber = (value: { toString(): string } | null) => (value === null ? null : Number(value));

// API shape: Decimals → numbers, skills flattened, the latest upload as a single object.
export function toCandidateProfileResponse(profile: CandidateProfileWithRelations) {
  const { skills, resumes, yearsOfExperience, ...rest } = profile;
  return {
    ...rest,
    yearsOfExperience: toNumber(yearsOfExperience),
    skills: skills.map(({ skill, yearsOfExperience: years, source }) => ({
      ...skill,
      yearsOfExperience: toNumber(years),
      source,
    })),
    latestResume: resumes[0] ?? null,
  };
}
