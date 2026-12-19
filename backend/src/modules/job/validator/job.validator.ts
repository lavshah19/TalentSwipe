import { z } from "zod";
import {
  EmploymentType,
  ExperienceLevel,
  JobStatus,
  WorkMode,
} from "../../../generated/prisma/client.js";

const years = z.number().min(0).max(50);
const optionalText = (max: number) => z.string().trim().min(1).max(max).nullish();

export const jobSkillODT = z.object({
  name: z.string().trim().min(1).max(100),
  isRequired: z.boolean().default(true),
  minYears: years.nullish(),
});

// No defaults here: PATCH reuses these fields as optional, and a default would overwrite
// whatever the job already has. Defaults live on the create schema only.
const jobFields = {
  title: z.string().trim().min(3, "Title must be at least 3 characters").max(200),
  description: z.string().trim().min(1, "Description is required").max(20_000),
  employmentType: z.enum(EmploymentType),
  workMode: z.enum(WorkMode),
  experienceLevel: z.enum(ExperienceLevel),
  location: optionalText(200),
  minYears: years.nullish(),
  salaryMin: z.number().int().min(0).nullish(),
  salaryMax: z.number().int().min(0).nullish(),
  currency: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z]{3}$/, "Currency must be a 3-letter ISO code like USD")
    .nullish(),
  openings: z.number().int().min(1).max(1000),
  skills: z.array(jobSkillODT).max(50, "At most 50 skills"),
};

export const createJobODT = z.object({
  ...jobFields,
  openings: jobFields.openings.default(1),
  skills: jobFields.skills.default([]),
});

export const updateJobODT = z
  .object(jobFields)
  .partial()
  .refine((body) => Object.keys(body).length > 0, "Send at least one field to update");

export const jobIdParamsODT = z.object({ id: z.uuid("Invalid job id") });

export const listMyJobsQueryODT = z.object({ status: z.enum(JobStatus).optional() });

export type JobSkillInput = z.infer<typeof jobSkillODT>;
export type CreateJobInput = z.infer<typeof createJobODT>;
export type UpdateJobInput = z.infer<typeof updateJobODT>;
export type JobIdParams = z.infer<typeof jobIdParamsODT>;
export type ListMyJobsQuery = z.infer<typeof listMyJobsQueryODT>;
