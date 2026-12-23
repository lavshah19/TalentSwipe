import { z } from "zod";
import { EXPERIENCE_LEVEL_LABELS, WORK_MODE_LABELS, keysOf } from "@/constant/enums";
import { EMPLOYMENT_TYPE_LABELS } from "../constant/jobOptions";

// Mirrors the API's job validator (backend job/validator/job.validator.ts). Empty text is "",
// empty numbers null; utils/jobValues converts to the API body.
const choose = "Choose one";
const money = z.number("Enter a number").int("Whole numbers only").min(0, "Can't be negative").nullable();

export const jobSchema = z
  .object({
    title: z.string().trim().min(3, "Title must be at least 3 characters").max(200),
    description: z.string().trim().min(1, "Description is required").max(20_000),
    employmentType: z.enum(keysOf(EMPLOYMENT_TYPE_LABELS), choose),
    workMode: z.enum(keysOf(WORK_MODE_LABELS), choose),
    experienceLevel: z.enum(keysOf(EXPERIENCE_LEVEL_LABELS), choose),
    location: z.string().trim().max(200),
    minYears: z.number("Enter a number").min(0).max(50, "At most 50").nullable(),
    salaryMin: money,
    salaryMax: money,
    currency: z.string().trim().regex(/^([A-Za-z]{3})?$/, "Use a 3-letter code like USD"),
    openings: z.number("Enter a number").int("Whole numbers only").min(1, "At least 1").max(1000),
    skills: z
      .array(z.object({ name: z.string(), isRequired: z.boolean(), minYears: z.number().nullable() }))
      .max(50, "At most 50 skills"),
  })
  .refine((v) => v.salaryMin === null || v.salaryMax === null || v.salaryMin <= v.salaryMax, {
    message: "Maximum must be at least the minimum",
    path: ["salaryMax"],
  });

export type JobValues = z.infer<typeof jobSchema>;

// Publishing needs one skill the candidate must have (the API says 422 otherwise).
export const hasRequiredSkill = (v: Pick<JobValues, "skills">) => v.skills.some((s) => s.isRequired);
