import { MatchStage } from "../../../generated/prisma/client.js";
import {
  PIPELINE,
  STAGES_BY_SIDE,
  TERMINAL_STAGES,
  type MatchSide,
} from "../constant/matchStages.js";

// The whole transition table (IMPLEMENTATION_PLAN T22):
//   recruiter: forward along PIPELINE (one or more steps), or any open stage → REJECTED
//   candidate: any open stage → WITHDRAWN
//   HIRED / REJECTED / WITHDRAWN are final.
export function canChangeStage(side: MatchSide, from: MatchStage, to: MatchStage): boolean {
  if (TERMINAL_STAGES.includes(from) || !STAGES_BY_SIDE[side].includes(to)) return false;
  if (to === MatchStage.REJECTED || to === MatchStage.WITHDRAWN) return true;
  return PIPELINE.indexOf(to) > PIPELINE.indexOf(from);
}
