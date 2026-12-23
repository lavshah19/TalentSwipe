import type { ExperienceLevel, WorkMode } from "@/constant/enums";

export type JobStatus = "DRAFT" | "OPEN" | "PAUSED" | "CLOSED";
export type EmploymentType = "FULL_TIME" | "PART_TIME" | "CONTRACT" | "INTERNSHIP" | "FREELANCE";
export type JobAction = "publish" | "pause" | "close";

export interface JobSkill {
  id: string;
  name: string;
  slug: string;
  isRequired: boolean;
  minYears: number | null;
}

// Mirrors the API's job (backend job/utils/toJobResponse.ts). Dates are ISO strings.
export interface Job {
  id: string;
  title: string;
  description: string;
  employmentType: EmploymentType;
  workMode: WorkMode;
  experienceLevel: ExperienceLevel;
  location: string | null;
  minYears: number | null;
  salaryMin: number | null;
  salaryMax: number | null;
  currency: string | null;
  openings: number;
  status: JobStatus;
  skills: JobSkill[];
  company: { name: string; slug: string; logoKey: string | null };
  publishedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

// Body of POST /api/jobs (PATCH takes any subset).
export interface JobInput {
  title: string;
  description: string;
  employmentType: EmploymentType;
  workMode: WorkMode;
  experienceLevel: ExperienceLevel;
  location: string | null;
  minYears: number | null;
  salaryMin: number | null;
  salaryMax: number | null;
  currency: string | null;
  openings: number;
  skills: { name: string; isRequired: boolean; minYears: number | null }[];
}
