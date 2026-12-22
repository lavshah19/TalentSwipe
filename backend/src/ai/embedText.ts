// The text we turn into a vector (TECHNICAL_ARCHITECTURE §4.3). Deterministic (same profile →
// same text) and short: the parts that say what someone does or what a job needs, most
// important first. Labels help the model tell "React" the skill from "React" the company.

const MAX_CANDIDATE_SUMMARY = 1000;
const MAX_JOB_DESCRIPTION = 2000;

const line = (label: string, value: string | number | null | undefined) =>
  value === null || value === undefined || value === "" ? null : `${label}: ${value}`;
const join = (lines: (string | null)[]) => lines.filter(Boolean).join("\n");
const sorted = (names: string[]) => [...names].sort((a, b) => a.localeCompare(b)).join(", ");

export interface CandidateEmbedSource {
  headline: string | null;
  summary: string | null;
  experienceLevel: string | null;
  yearsOfExperience: number | null;
  skills: string[];
  experiences: { title: string; company: string }[]; // newest first
}

export function candidateEmbedText(c: CandidateEmbedSource): string {
  return join([
    line("Headline", c.headline),
    line("Level", c.experienceLevel),
    line("Years of experience", c.yearsOfExperience),
    line("Skills", sorted(c.skills)),
    line(
      "Recent roles",
      c.experiences
        .slice(0, 3)
        .map((e) => `${e.title} at ${e.company}`)
        .join("; "),
    ),
    line("Summary", c.summary?.slice(0, MAX_CANDIDATE_SUMMARY)),
  ]);
}

export interface JobEmbedSource {
  title: string;
  description: string;
  experienceLevel: string;
  workMode: string;
  skills: { name: string; isRequired: boolean }[];
}

export function jobEmbedText(j: JobEmbedSource): string {
  const names = (required: boolean) =>
    j.skills.filter((s) => s.isRequired === required).map((s) => s.name);
  return join([
    line("Title", j.title),
    line("Level", j.experienceLevel),
    line("Work mode", j.workMode),
    line("Required skills", sorted(names(true))),
    line("Nice-to-have skills", sorted(names(false))),
    line("Description", j.description.slice(0, MAX_JOB_DESCRIPTION)),
  ]);
}
