import { SkillSource, type Prisma } from "../../../generated/prisma/client.js";
import type { ConfirmProfileInput } from "../validator/confirmProfile.validator.js";

type WithoutCandidate<T> = Omit<T, "candidateId">;
export interface ConfirmedProfileData {
  profile: Prisma.CandidateProfileUncheckedUpdateInput;
  skills: WithoutCandidate<Prisma.CandidateSkillCreateManyInput>[];
  experiences: WithoutCandidate<Prisma.WorkExperienceCreateManyInput>[];
  educations: WithoutCandidate<Prisma.EducationCreateManyInput>[];
}
interface SkillRow {
  id: string;
  slug: string;
}

const source = (edited: boolean) => (edited ? SkillSource.MANUAL : SkillSource.AI);
const toDate = (month: string | null) => (month ? new Date(`${month}-01T00:00:00.000Z`) : null);

// Confirm payload → rows to write. Pure: skill names are already upserted (`skillRows`) and
// `slugOf` maps a name to its row. Two names for one skill ("ReactJS", "React") become one row:
// the higher years, and MANUAL if either was edited.
export function toConfirmedProfileData(
  input: ConfirmProfileInput,
  skillRows: SkillRow[],
  slugOf: (name: string) => string | null,
): ConfirmedProfileData {
  const idBySlug = new Map(skillRows.map((row) => [row.slug, row.id]));
  const skills = new Map<string, { years: number | null; edited: boolean }>();
  for (const skill of input.skills) {
    const skillId = idBySlug.get(slugOf(skill.name) ?? "");
    if (!skillId) continue; // unusable name, e.g. only punctuation
    const prev = skills.get(skillId);
    const known = [prev?.years, skill.years].filter((y): y is number => y != null);
    skills.set(skillId, {
      years: known.length ? Math.max(...known) : null,
      edited: skill.edited || Boolean(prev?.edited),
    });
  }

  return {
    profile: {
      headline: input.headline,
      summary: input.summary,
      location: input.location,
      yearsOfExperience: input.yearsOfExperience,
      experienceLevel: input.experienceLevel,
      activeResumeId: input.resumeId,
    },
    skills: [...skills].map(([skillId, { years, edited }]) => ({
      skillId,
      yearsOfExperience: years,
      source: source(edited),
    })),
    experiences: input.experiences.map(({ edited, startDate, endDate, ...rest }) => ({
      ...rest,
      startDate: toDate(startDate),
      endDate: toDate(endDate),
      source: source(edited),
    })),
    educations: input.educations.map(({ edited, startDate, endDate, ...rest }) => ({
      ...rest,
      startDate: toDate(startDate),
      endDate: toDate(endDate),
      source: source(edited),
    })),
  };
}
