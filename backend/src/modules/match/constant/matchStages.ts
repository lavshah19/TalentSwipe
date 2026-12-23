import { MatchStage } from "../../../generated/prisma/client.js";

// The hiring pipeline, in order. A recruiter moves a match forward (one step or several).
export const PIPELINE: MatchStage[] = [
  MatchStage.MATCHED,
  MatchStage.SCREENING,
  MatchStage.INTERVIEW,
  MatchStage.OFFER,
  MatchStage.HIRED,
];

// No way out of these.
export const TERMINAL_STAGES: MatchStage[] = [
  MatchStage.HIRED,
  MatchStage.REJECTED,
  MatchStage.WITHDRAWN,
];

export type MatchSide = "CANDIDATE" | "RECRUITER";

// The stages each side may ever set. Anything else is a permission error (403), not a conflict.
export const STAGES_BY_SIDE: Record<MatchSide, MatchStage[]> = {
  RECRUITER: [...PIPELINE.slice(1), MatchStage.REJECTED],
  CANDIDATE: [MatchStage.WITHDRAWN],
};
