import createHttpError from "http-errors";
import { SwipeDirection, SwipeSide } from "../../../generated/prisma/client.js";
import { CandidateService } from "../../candidate/services/candidate.service.js";
import { FeedService } from "../../feed/services/feed.service.js";
import { JobService } from "../../job/services/job.service.js";
import { MatchService } from "../../match/services/match.service.js";
import { SwipeRepository } from "../repository/swipe.repository.js";
import type { SwipeInput } from "../validator/swipe.validator.js";

const OTHER_SIDE = { CANDIDATE: SwipeSide.RECRUITER, RECRUITER: SwipeSide.CANDIDATE } as const;

export class SwipeService {
  // TECHNICAL_ARCHITECTURE §3.3, no wrapping transaction: (1) save our swipe (committed),
  // (2) if RIGHT, look for the other side's RIGHT, (3) create the match with ON CONFLICT.
  // Each side checks *after* its own commit, so when both swipe at once the later check always
  // sees both rows, and the unique constraint keeps a single match.
  static async swipe(userId: string, input: SwipeInput) {
    const { candidateId, side } = await SwipeService.resolveSide(userId, input);
    const explanation = await FeedService.scorePair(candidateId, input.jobId);
    const { score } = explanation;

    await SwipeRepository.upsert({
      candidateId,
      jobId: input.jobId,
      side,
      direction: input.direction,
      score, // what the card showed: for tuning the score later
      swipedById: userId,
    });

    if (input.direction !== SwipeDirection.RIGHT) return { matched: false };
    if (!(await SwipeRepository.isRight(candidateId, input.jobId, OTHER_SIDE[side]))) {
      return { matched: false };
    }
    const { matchId } = await MatchService.createIfAbsent(candidateId, input.jobId, explanation);
    return { matched: true, matchId };
  }

  // Job seekers have a candidate profile (made at sign-up), recruiters don't: that decides the side.
  private static async resolveSide(userId: string, input: SwipeInput) {
    const myCandidateId = await CandidateService.findCandidateId(userId);
    if (myCandidateId) {
      if (input.candidateId) throw createHttpError(422, "candidateId is only sent by recruiters");
      await JobService.getOpenJob(input.jobId);
      return { candidateId: myCandidateId, side: SwipeSide.CANDIDATE };
    }

    if (!input.candidateId) throw createHttpError(422, "Recruiters must send candidateId");
    await JobService.getOwnedOpenJob(userId, input.jobId); // 403 no company · 404 · 409
    await CandidateService.getSwipeableCandidate(input.candidateId);
    return { candidateId: input.candidateId, side: SwipeSide.RECRUITER };
  }
}
