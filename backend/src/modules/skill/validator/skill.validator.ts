import { z } from "zod";

export const searchSkillsODT = z.object({
  q: z.string().trim().min(1, "Type at least one character").max(100),
});

export type SearchSkillsQuery = z.infer<typeof searchSkillsODT>;
