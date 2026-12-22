import { MatchRepository } from "../repository/match.repository.js";

export class MatchService {
  // Called after both RIGHT swipes are committed. Safe under concurrency (see the repository).
  static async createIfAbsent(candidateId: string, jobId: string, score: number) {
    const createdId = await MatchRepository.createIfAbsent(candidateId, jobId, score);
    if (createdId) return { matchId: createdId, created: true };
    const existing = await MatchRepository.findIdByPair(candidateId, jobId);
    return { matchId: existing!.id, created: false };
  }
}
