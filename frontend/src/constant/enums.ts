// Enums shared by profiles and jobs (backend prisma/schema.prisma), with their display labels.

export type WorkMode = "ONSITE" | "REMOTE" | "HYBRID";
export type ExperienceLevel = "INTERN" | "JUNIOR" | "MID" | "SENIOR" | "LEAD" | "EXECUTIVE";

export const WORK_MODE_LABELS: Record<WorkMode, string> = {
  REMOTE: "Remote",
  HYBRID: "Hybrid",
  ONSITE: "On-site",
};

export const EXPERIENCE_LEVEL_LABELS: Record<ExperienceLevel, string> = {
  INTERN: "Intern",
  JUNIOR: "Junior",
  MID: "Mid-level",
  SENIOR: "Senior",
  LEAD: "Lead",
  EXECUTIVE: "Executive",
};

// for z.enum(): the keys of a label map, as a non-empty tuple
export const keysOf = <K extends string>(labels: Record<K, string>) => Object.keys(labels) as [K, ...K[]];

// <option>s for a <select>
export const optionsOf = <K extends string>(labels: Record<K, string>) =>
  Object.entries(labels) as [K, string][];
