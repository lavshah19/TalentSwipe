import createHttpError from "http-errors";
import { NotificationType } from "../../../generated/prisma/client.js";
import { logger } from "../../../config/logger.js";
import { CandidateService } from "../../candidate/services/candidate.service.js";
import { CompanyService } from "../../company/services/company.service.js";
import { NotificationService } from "../../notification/services/notification.service.js";
import { MATCH_MESSAGES } from "../constant/matchMessages.js";
import { MatchRepository, type MatchRow, type MatchScope } from "../repository/match.repository.js";
import { toMatchResponse } from "../utils/toMatchResponse.js";
import type { ListMatchesQuery } from "../validator/match.validator.js";

// The deterministic "why" stored on the match (an LLM summary may be added in Phase 2, T19).
export interface MatchExplanation {
  score: number;
  matchedSkills: string[];
  missingSkills: string[];
}

const notFound = () => createHttpError(404, "Match not found");

export class MatchService {
  // Called after both RIGHT swipes are committed. Safe under concurrency (see the repository).
  // Only the call that actually created the match notifies, so nobody is notified twice.
  static async createIfAbsent(candidateId: string, jobId: string, explanation: MatchExplanation) {
    const createdId = await MatchRepository.createIfAbsent({
      candidateId,
      jobId,
      score: explanation.score,
      explanation: { ...explanation },
    });
    if (!createdId) {
      const existing = await MatchRepository.findIdByPair(candidateId, jobId);
      return { matchId: existing!.id, created: false };
    }
    await MatchService.notifyNewMatch(createdId);
    return { matchId: createdId, created: true };
  }

  // Job seekers see their own matches; recruiters see their company's (filter by job/stage).
  static async listMine(userId: string, filters: ListMatchesQuery) {
    const matches = await MatchRepository.list(await MatchService.scopeOf(userId), filters);
    return matches.map(toMatchResponse);
  }

  static async getMine(userId: string, matchId: string) {
    return toMatchResponse(await MatchService.findForParticipant(userId, matchId));
  }

  // The participant check (also used by chat, T21): the match's candidate, or any recruiter of the
  // job's company. Anyone else gets 404, so match ids don't leak.
  static async findForParticipant(userId: string, matchId: string) {
    const match = await MatchRepository.findById(matchId);
    if (!match) throw notFound();
    if (match.candidate.userId === userId) return match;
    const ctx = await CompanyService.findRecruiterContext(userId);
    if (ctx?.companyId === match.job.companyId) return match;
    throw notFound();
  }

  private static async scopeOf(userId: string): Promise<MatchScope> {
    const candidateId = await CandidateService.findCandidateId(userId);
    if (candidateId) return { candidateId };
    const { companyId } = await CompanyService.getRecruiterContext(userId); // 403 without company
    return { job: { companyId } };
  }

  // The match is already saved; a failed notification must not turn the swipe into an error.
  // ponytail: DB rows only. T20 makes NotificationService also push them live.
  private static async notifyNewMatch(matchId: string) {
    try {
      const match = (await MatchRepository.findById(matchId)) as MatchRow;
      const { job, candidate } = match;
      const ids = { matchId, jobId: job.id };
      await NotificationService.create(candidate.userId, NotificationType.NEW_MATCH, {
        ...ids,
        title: MATCH_MESSAGES.title,
        body: MATCH_MESSAGES.forCandidate(job.company.name, job.title),
      });
      await NotificationService.createForEach(
        await CompanyService.listRecruiterUserIds(job.companyId),
        NotificationType.NEW_MATCH,
        {
          ...ids,
          title: MATCH_MESSAGES.title,
          body: MATCH_MESSAGES.forRecruiters(candidate.user.fullName ?? "A candidate", job.title),
        },
      );
    } catch (err) {
      logger.error({ err, matchId }, "Could not create NEW_MATCH notifications");
    }
  }
}
