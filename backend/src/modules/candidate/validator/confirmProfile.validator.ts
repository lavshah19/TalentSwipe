import { z } from "zod";
import { ExperienceLevel } from "../../../generated/prisma/client.js";

// The review screen sends back the draft (GET .../resumes/:id/draft), edited. Same shape, plus
// `edited` per item: true when the candidate changed or added it (stored as source MANUAL).
// Every key is required: confirm replaces the whole profile, so nothing is left implicit.

const text = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .nullable()
    .transform((v) => v || null);
const month = z
  .string()
  .regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'Use "YYYY-MM"')
  .nullable();
const years = z.number().min(0).max(60).nullable();
const edited = z.boolean().default(false);

// "YYYY-MM" strings compare correctly as text
const datesInOrder = (item: { startDate: string | null; endDate: string | null }) =>
  !item.startDate || !item.endDate || item.startDate <= item.endDate;
const dateOrder = { message: "endDate is before startDate", path: ["endDate"] };

export const confirmProfileODT = z.object({
  resumeId: z.uuid("Invalid resume id"),
  headline: text(200),
  summary: text(5000),
  location: text(200),
  yearsOfExperience: years,
  experienceLevel: z.enum(ExperienceLevel).nullable(),
  skills: z.array(z.object({ name: z.string().trim().min(1).max(100), years, edited })).max(100),
  experiences: z
    .array(
      z
        .object({
          company: z.string().trim().min(1).max(200),
          title: z.string().trim().min(1).max(200),
          location: text(200),
          startDate: month,
          endDate: month,
          description: text(5000),
          edited,
        })
        .refine(datesInOrder, dateOrder),
    )
    .max(30),
  educations: z
    .array(
      z
        .object({
          institution: z.string().trim().min(1).max(200),
          degree: text(200),
          fieldOfStudy: text(200),
          startDate: month,
          endDate: month,
          grade: text(50),
          edited,
        })
        .refine(datesInOrder, dateOrder),
    )
    .max(15),
});

export type ConfirmProfileInput = z.infer<typeof confirmProfileODT>;
