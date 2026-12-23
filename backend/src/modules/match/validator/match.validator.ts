import { z } from "zod";
import { MatchStage } from "../../../generated/prisma/client.js";

export const listMatchesQueryODT = z.object({
  jobId: z.uuid("Invalid job id").optional(),
  stage: z.enum(MatchStage).optional(),
});
export const matchIdParamsODT = z.object({ id: z.uuid("Invalid match id") });

// expectedStage = the stage the user saw. If someone changed it meanwhile → 409, never a silent overwrite.
export const changeStageODT = z.object({
  stage: z.enum(MatchStage),
  expectedStage: z.enum(MatchStage),
});

export type ChangeStageInput = z.infer<typeof changeStageODT>;
export type ListMatchesQuery = z.infer<typeof listMatchesQueryODT>;
export type MatchIdParams = z.infer<typeof matchIdParamsODT>;
