import { z } from "zod";
import { ExperienceLevel } from "../../generated/prisma/client.js";

// What we ask the LLM to return. Every field is required-but-nullable (never optional):
// OpenAI's strict structured output needs every key present.
const text = (max: number) => z.string().max(max).nullable();
// "YYYY-MM". We still re-check it in code: never trust LLM dates.
const month = z.string().nullable().describe('Month as "YYYY-MM", or null if unknown');

export const resumeExtractionSchema = z.object({
  headline: text(200).describe("A one-line professional headline, e.g. 'Frontend Engineer'"),
  summary: text(2000).describe(
    "2-4 sentence summary in third person. Use the candidate's name or they/them; never guess gender",
  ),
  location: text(200),
  yearsOfExperience: z.number().min(0).max(60).nullable().describe("Total professional years"),
  experienceLevel: z.enum(ExperienceLevel).nullable(),
  skills: z
    .array(
      z.object({
        name: z.string().max(100).describe("One skill, e.g. 'React', not 'React and Vue'"),
        years: z.number().min(0).max(60).nullable(),
      }),
    )
    .max(60),
  experiences: z
    .array(
      z.object({
        company: z.string().max(200),
        title: z.string().max(200),
        location: text(200),
        startDate: month,
        endDate: month.describe('"YYYY-MM", or null if this is the current job'),
        description: text(2000),
      }),
    )
    .max(30),
  educations: z
    .array(
      z.object({
        institution: z.string().max(200),
        degree: text(200),
        fieldOfStudy: text(200),
        startDate: month,
        endDate: month,
        grade: text(50),
      }),
    )
    .max(15),
});

export type ResumeExtraction = z.infer<typeof resumeExtractionSchema>;

// What we store in Resume.parsedData after cleaning: same shape, skills normalized with a slug.
export type ResumeDraft = Omit<ResumeExtraction, "skills"> & {
  skills: { name: string; slug: string; years: number | null }[];
};
