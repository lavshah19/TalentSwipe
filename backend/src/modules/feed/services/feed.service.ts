import createHttpError from "http-errors";
import { compareSkills, matchScore, type FeedSkill } from "../../../ai/score.js";
import { JobStatus } from "../../../generated/prisma/client.js";
import { CandidateService } from "../../candidate/services/candidate.service.js";
import { JobService } from "../../job/services/job.service.js";
import { FeedRepository, type RankedRow } from "../repository/feed.repository.js";
import type { JobFeedQuery } from "../validator/feed.validator.js";

const FEED_SIZE = 20;

const flattenSkills = (skills: { isRequired: boolean; skill: { name: string; slug: string } }[]) =>
  skills.map(({ isRequired, skill }) => ({ ...skill, isRequired }));
const toNumber = (value: { toString(): string } | null) => (value === null ? null : Number(value));

// Ranked rows + card data → scored cards, best first. "Interested" candidates stay on top.
function scoreAndSort<T extends { id: string }, C>(
  ranked: RankedRow[],
  cards: T[],
  explain: (card: T) => { skills: FeedSkill[]; slugs: Set<string> },
  toItem: (
    card: T,
    row: RankedRow,
    score: ReturnType<typeof compareSkills>,
  ) => C & { score: number },
) {
  const cardById = new Map(cards.map((card) => [card.id, card]));
  return ranked
    .flatMap((row) => {
      const card = cardById.get(row.id);
      if (!card) return []; // deleted between the two queries
      const { skills, slugs } = explain(card);
      const comparison = compareSkills(skills, slugs);
      return [{ row, item: toItem(card, row, comparison) }];
    })
    .sort(
      (a, b) => Number(b.row.interested) - Number(a.row.interested) || b.item.score - a.item.score,
    )
    .slice(0, FEED_SIZE)
    .map(({ item }) => item);
}

export class FeedService {
  // The score and skill explanation of one pair, the same numbers its feed card shows. Stored on
  // the swipe (T17) and the match (T18).
  static async scorePair(candidateId: string, jobId: string) {
    const [similarity, jobSkills, slugs] = await Promise.all([
      FeedRepository.pairSimilarity(candidateId, jobId),
      FeedRepository.findJobSkills(jobId),
      FeedRepository.findCandidateSkillSlugs(candidateId),
    ]);
    const { matchedSkills, missingSkills, coverage } = compareSkills(jobSkills, slugs);
    return { score: matchScore(similarity, coverage), matchedSkills, missingSkills };
  }

  // The job seeker's swipe deck.
  static async jobsForCandidate(userId: string, filters: JobFeedQuery) {
    const candidateId = await CandidateService.getCandidateId(userId);
    const [ranked, mySlugs] = await Promise.all([
      FeedRepository.rankJobsForCandidate(candidateId, filters),
      FeedRepository.findCandidateSkillSlugs(candidateId),
    ]);
    const cards = await FeedRepository.findJobCards(ranked.map((r) => r.id));

    return scoreAndSort(
      ranked,
      cards,
      (job) => ({ skills: flattenSkills(job.skills), slugs: mySlugs }),
      ({ skills: _skills, ...job }, row, { matchedSkills, missingSkills, coverage }) => ({
        job,
        score: matchScore(row.similarity, coverage),
        matchedSkills,
        missingSkills,
      }),
    );
  }

  // A recruiter's deck for one of their own OPEN jobs. Candidates are anonymous here (no name)
  // until there's a match.
  static async candidatesForJob(userId: string, jobId: string) {
    const job = await JobService.getOwned(userId, jobId); // 404 if not this company's job
    if (job.status !== JobStatus.OPEN) throw createHttpError(409, "Only an open job has a feed");

    const ranked = await FeedRepository.rankCandidatesForJob(job.id);
    const cards = await FeedRepository.findCandidateCards(ranked.map((r) => r.id));

    return scoreAndSort(
      ranked,
      cards,
      (candidate) => ({
        skills: job.skills,
        slugs: new Set(candidate.skills.map((s) => s.skill.slug)),
      }),
      (candidate, row, { matchedSkills, missingSkills, coverage }) => ({
        candidate: {
          ...candidate,
          yearsOfExperience: toNumber(candidate.yearsOfExperience),
          skills: candidate.skills.map((s) => s.skill.name).sort((a, b) => a.localeCompare(b)),
        },
        score: matchScore(row.similarity, coverage),
        matchedSkills,
        missingSkills,
        interestedInYou: row.interested,
      }),
    );
  }
}
