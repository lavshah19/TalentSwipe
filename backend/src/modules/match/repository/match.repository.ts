import { prisma } from "../../../lib/prisma.js";

export class MatchRepository {
  // INSERT … ON CONFLICT ("candidateId","jobId") DO NOTHING RETURNING id: when both sides swipe
  // at the same moment, the unique constraint keeps exactly one row. null = it already existed.
  static async createIfAbsent(candidateId: string, jobId: string, score: number) {
    const rows = await prisma.match.createManyAndReturn({
      data: [{ candidateId, jobId, score }],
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
}
