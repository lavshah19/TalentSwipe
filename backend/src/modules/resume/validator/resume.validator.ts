import { z } from "zod";

export const resumeIdParamsODT = z.object({ id: z.uuid("Invalid resume id") });

export type ResumeIdParams = z.infer<typeof resumeIdParamsODT>;
