import type { ResumeDraft } from "@/modules/resume/types";
import type { ReviewValues } from "../schema/review.schema";
import type { CandidateProfile } from "../types";

type Nullable<T> = { [K in keyof T]: T[K] extends string ? string | null : T[K] };
type Edited<T> = Nullable<T> & { edited: boolean };

// Body of POST /api/candidates/me/profile/confirm.
export interface ConfirmProfileInput extends Omit<
  Nullable<ReviewValues>,
  "skills" | "experiences" | "educations" | "experienceLevel"
> {
  resumeId: string;
  experienceLevel: ReviewValues["experienceLevel"] | null;
  skills: (ReviewValues["skills"][number] & { edited: boolean })[];
  experiences: Edited<ReviewValues["experiences"][number]>[];
  educations: Edited<ReviewValues["educations"][number]>[];
}

// null ↔ "" for every string field of a flat object (form inputs can't hold null)
const toForm = <T extends object>(o: T) =>
  Object.fromEntries(Object.entries(o).map(([k, v]) => [k, v ?? (typeof v === "number" ? v : "")])) as never;
const toApi = <T extends object>(o: T) =>
  Object.fromEntries(Object.entries(o).map(([k, v]) => [k, typeof v === "string" ? v.trim() || null : v])) as never;

// Prefill: the AI draft, falling back to what the profile already has.
export function draftToValues(draft: ResumeDraft, profile: CandidateProfile): ReviewValues {
  return {
    headline: draft.headline ?? profile.headline ?? "",
    summary: draft.summary ?? profile.summary ?? "",
    location: draft.location ?? profile.location ?? "",
    yearsOfExperience: draft.yearsOfExperience,
    experienceLevel: draft.experienceLevel ?? profile.experienceLevel ?? "",
    skills: draft.skills.map(({ name, years }) => ({ name, years })),
    experiences: draft.experiences.map((e) => toForm(e)),
    educations: draft.educations.map((e) => toForm(e)),
  };
}

// An item is "edited" (source MANUAL) unless it's exactly one the AI drafted. Compared by value,
// not position, so removing or reordering items doesn't mark the rest as edited.
// Sorted keys: the draft comes from a jsonb column, which doesn't keep the original key order.
const fingerprint = (o: object) => JSON.stringify(Object.entries(o).sort(([a], [b]) => a.localeCompare(b)));
const markEdited = <T extends object>(items: T[], drafted: object[]) => {
  const original = new Set(drafted.map((d) => fingerprint(toApi(d))));
  return items.map((item) => {
    const clean: T = toApi(item);
    return { ...clean, edited: !original.has(fingerprint(clean)) };
  });
};

export function toConfirmInput(values: ReviewValues, draft: ResumeDraft, resumeId: string): ConfirmProfileInput {
  const draftedSkills = new Set(draft.skills.map((s) => s.name.toLowerCase()));
  return {
    resumeId,
    headline: values.headline.trim() || null,
    summary: values.summary.trim() || null,
    location: values.location.trim() || null,
    yearsOfExperience: values.yearsOfExperience,
    experienceLevel: values.experienceLevel || null,
    skills: values.skills.map((s) => ({ ...s, name: s.name.trim(), edited: !draftedSkills.has(s.name.trim().toLowerCase()) })),
    experiences: markEdited(values.experiences, draft.experiences),
    educations: markEdited(values.educations, draft.educations),
  };
}
