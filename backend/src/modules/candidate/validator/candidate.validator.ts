import { z } from "zod";
import { ExperienceLevel, WorkMode } from "../../../generated/prisma/client.js";

// null clears a field; leaving it out keeps it.
const optionalText = (max: number) => z.string().trim().min(1).max(max).nullish();

export const updateCandidateProfileODT = z
  .object({
    headline: optionalText(200),
    summary: optionalText(5000),
    location: optionalText(200),
    preferredWorkMode: z.enum(WorkMode).nullish(),
    experienceLevel: z.enum(ExperienceLevel).nullish(),
    openToWork: z.boolean(),
  })
  .partial()
  .refine((body) => Object.keys(body).length > 0, "Send at least one field to update");

export type UpdateCandidateProfileInput = z.infer<typeof updateCandidateProfileODT>;
