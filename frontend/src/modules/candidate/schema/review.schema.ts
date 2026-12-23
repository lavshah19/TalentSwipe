import { z } from "zod";
import { EXPERIENCE_LEVEL_LABELS, keysOf } from "@/constant/enums";

// The review form, mirroring the API's confirm rules (backend confirmProfile.validator.ts) so
// mistakes show inline. Empty text = "", empty number = null; utils/reviewValues converts both ways.
const text = (max: number) => z.string().max(max, `At most ${max} characters`);
const required = (label: string, max: number) => z.string().trim().min(1, `${label} is required`).max(max);
// <input type="month"> gives "YYYY-MM" or ""
const month = z.string().regex(/^(\d{4}-(0[1-9]|1[0-2]))?$/, "Use YYYY-MM");
const years = z.number("Enter a number").min(0).max(60).nullable();

// "YYYY-MM" strings compare correctly as text
const inOrder = (i: { startDate: string; endDate: string }) => !i.startDate || !i.endDate || i.startDate <= i.endDate;
const dateOrder = { message: "End date is before the start date", path: ["endDate"] };

export const reviewSchema = z.object({
  headline: text(200),
  summary: text(5000),
  location: text(200),
  yearsOfExperience: years,
  experienceLevel: z.enum(keysOf(EXPERIENCE_LEVEL_LABELS)).or(z.literal("")),
  skills: z.array(z.object({ name: required("Skill", 100), years })).max(100, "At most 100 skills"),
  experiences: z
    .array(
      z
        .object({
          company: required("Company", 200),
          title: required("Job title", 200),
          location: text(200),
          startDate: month,
          endDate: month,
          description: text(5000),
        })
        .refine(inOrder, dateOrder),
    )
    .max(30),
  educations: z
    .array(
      z
        .object({
          institution: required("School", 200),
          degree: text(200),
          fieldOfStudy: text(200),
          startDate: month,
          endDate: month,
          grade: text(50),
        })
        .refine(inOrder, dateOrder),
    )
    .max(15),
});

export type ReviewValues = z.infer<typeof reviewSchema>;
