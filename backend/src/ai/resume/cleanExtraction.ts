import type { ResumeExtraction } from "./schema";

// Deterministic clean-up of LLM output before anything is stored: trims text, drops empty
// entries, and keeps a date only if it's a real "YYYY-MM" (otherwise null).

const MONTH = /^(\d{4})-(\d{2})$/;

export function cleanMonth(value: string | null): string | null {
  const match = value?.trim().match(MONTH);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const maxYear = new Date().getUTCFullYear() + 6; // expected graduation dates are fine
  return year >= 1950 && year <= maxYear && month >= 1 && month <= 12 ? match[0] : null;
}

const cleanText = (value: string | null) => value?.replace(/\s+/g, " ").trim() || null;

export function cleanExtraction(raw: ResumeExtraction): ResumeExtraction {
  return {
    headline: cleanText(raw.headline),
    summary: raw.summary?.trim() || null,
    location: cleanText(raw.location),
    yearsOfExperience: raw.yearsOfExperience,
    experienceLevel: raw.experienceLevel,
    skills: raw.skills
      .map((s) => ({ name: s.name.trim(), years: s.years }))
      .filter((s) => s.name.length > 0),
    experiences: raw.experiences
      .map((e) => ({
        company: e.company.trim(),
        title: e.title.trim(),
        location: cleanText(e.location),
        startDate: cleanMonth(e.startDate),
        endDate: cleanMonth(e.endDate),
        description: e.description?.trim() || null,
      }))
      .filter((e) => e.company && e.title),
    educations: raw.educations
      .map((e) => ({
        institution: e.institution.trim(),
        degree: cleanText(e.degree),
        fieldOfStudy: cleanText(e.fieldOfStudy),
        startDate: cleanMonth(e.startDate),
        endDate: cleanMonth(e.endDate),
        grade: cleanText(e.grade),
      }))
      .filter((e) => e.institution),
  };
}
