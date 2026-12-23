import type { DefaultValues } from "react-hook-form";
import type { JobValues } from "../schema/job.schema";
import type { Job, JobInput } from "../types";

// An existing job → form values (null text → ""). New jobs leave the selects unchosen.
export function jobToValues(job?: Job): DefaultValues<JobValues> {
  if (!job) {
    return { title: "", description: "", location: "", minYears: null, salaryMin: null, salaryMax: null, currency: "", openings: 1, skills: [] };
  }
  return {
    title: job.title,
    description: job.description,
    employmentType: job.employmentType,
    workMode: job.workMode,
    experienceLevel: job.experienceLevel,
    location: job.location ?? "",
    minYears: job.minYears,
    salaryMin: job.salaryMin,
    salaryMax: job.salaryMax,
    currency: job.currency ?? "",
    openings: job.openings,
    skills: job.skills.map(({ name, isRequired, minYears }) => ({ name, isRequired, minYears })),
  };
}

export function toJobInput(v: JobValues): JobInput {
  return {
    ...v,
    title: v.title.trim(),
    description: v.description.trim(),
    location: v.location.trim() || null,
    currency: v.currency.trim().toUpperCase() || null,
  };
}

// For PATCH: only what the recruiter changed. Saving an open job with changed text re-runs its
// embedding (an OpenAI call), so untouched fields must not be sent.
export function changedOnly(input: JobInput, dirty: Partial<Record<keyof JobValues, unknown>>): Partial<JobInput> {
  return Object.fromEntries(Object.entries(input).filter(([key]) => key in dirty)) as Partial<JobInput>;
}
