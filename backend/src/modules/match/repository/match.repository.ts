import type { MatchStage, Prisma } from "../../../generated/prisma/client.js";
import { prisma } from "../../../lib/prisma.js";
import type { ListMatchesQuery } from "../validator/match.validator.js";

// What both sides see. After a match the candidate's name is shown (feeds are anonymous).
export const matchSelect = {
  id: true,
  stage: true,
  stageChangedAt: true,
  score: true,
  matchedAt: true,
  lastMessageAt: true,
  job: {
    select: {
      id: true,
      title: true,
      status: true,
      companyId: true, // for the participant check; removed from responses
      company: { select: { name: true, slug: true, logoKey: true } },
    },
  },
  candidate: {
    select: {
      id: true,
      userId: true, // for the participant check; removed from responses
      headline: true,
      location: true,
      experienceLevel: true,
      user: { select: { fullName: true } },
    },
  },
} as const satisfies Prisma.MatchSelect;

export type MatchRow = Prisma.MatchGetPayload<{ select: typeof matchSelect }>;
export type MatchScope = { candidateId: string } | { job: { companyId: string } };

export class MatchRepository {
  // INSERT … ON CONFLICT ("candidateId","jobId") DO NOTHING RETURNING id: when both sides swipe
  // at the same moment, the unique constraint keeps exactly one row. null = it already existed.
  static async createIfAbsent(data: Prisma.MatchCreateManyInput) {
    const rows = await prisma.match.createManyAndReturn({
      data: [data],
      skipDuplicates: true,
      select: { id: true },
    });
    return rows[0]?.id ?? null;
  }

  static async findIdByPair(candidateId: string, jobId: string) {
    return prisma.match.findUnique({
      where: { candidateId_jobId: { candidateId, jobId } },
      select: { id: true },
    });
  }

  // Compare-and-set (TECHNICAL_ARCHITECTURE §3.3): only changes the row if it's still in the
  // stage the user saw. false = someone else changed it first.
  static async changeStage(id: string, expected: MatchStage, stage: MatchStage) {
    const { count } = await prisma.match.updateMany({
      where: { id, stage: expected },
      data: { stage, stageChangedAt: new Date() },
    });
    return count === 1;
  }

  static async list(scope: MatchScope, filters: ListMatchesQuery) {
    return prisma.match.findMany({
      where: { ...scope, ...filters },
      select: matchSelect,
      // inbox order: latest conversation first, then newest match
      orderBy: [{ lastMessageAt: { sort: "desc", nulls: "last" } }, { matchedAt: "desc" }],
    });
  }

  static async findById(id: string) {
    return prisma.match.findUnique({
      where: { id },
      select: { ...matchSelect, explanation: true },
    });
  }
}
