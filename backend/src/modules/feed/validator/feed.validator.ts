import { z } from "zod";
import { ExperienceLevel, WorkMode } from "../../../generated/prisma/client.js";

export const jobFeedQueryODT = z.object({
  workMode: z.enum(WorkMode).optional(),
  experienceLevel: z.enum(ExperienceLevel).optional(),
  location: z.string().trim().min(1).max(100).optional(),
});

export type JobFeedQuery = z.infer<typeof jobFeedQueryODT>;
