import { z } from "zod";
import { SwipeDirection } from "../../../generated/prisma/client.js";

// Job seekers send { jobId, direction }; recruiters also say which candidate: { jobId, candidateId, direction }.
export const swipeODT = z.object({
  jobId: z.uuid("Invalid job id"),
  candidateId: z.uuid("Invalid candidate id").optional(),
  direction: z.enum(SwipeDirection),
});

export type SwipeInput = z.infer<typeof swipeODT>;
