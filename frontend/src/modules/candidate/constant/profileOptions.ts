import type { ExperienceLevel, WorkMode } from "../types";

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

export const EXPERIENCE_LEVELS = Object.keys(EXPERIENCE_LEVEL_LABELS) as [ExperienceLevel, ...ExperienceLevel[]];
