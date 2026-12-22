import { z } from "zod";
import { MatchStage } from "../../../generated/prisma/client.js";

export const listMatchesQueryODT = z.object({
  jobId: z.uuid("Invalid job id").optional(),
  stage: z.enum(MatchStage).optional(),
});
export const matchIdParamsODT = z.object({ id: z.uuid("Invalid match id") });

export type ListMatchesQuery = z.infer<typeof listMatchesQueryODT>;
export type MatchIdParams = z.infer<typeof matchIdParamsODT>;
