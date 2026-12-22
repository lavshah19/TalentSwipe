import { prisma } from "../../../lib/prisma.js";
import type { SwipeDirection, SwipeSide } from "../../../generated/prisma/client.js";

export interface SwipeData {
  candidateId: string;
  jobId: string;
  side: SwipeSide;
  direction: SwipeDirection;
  score: number;
  swipedById: string;
}

export class SwipeRepository {
  // One row per (candidate, job, side): swiping again changes the direction, never adds a row.
  static async upsert({ candidateId, jobId, side, ...rest }: SwipeData) {
    await prisma.swipe.upsert({
      where: { candidateId_jobId_side: { candidateId, jobId, side } },
      create: { candidateId, jobId, side, ...rest },
      update: rest,
    });
  }

  static async isRight(candidateId: string, jobId: string, side: SwipeSide) {
    const swipe = await prisma.swipe.findUnique({
      where: { candidateId_jobId_side: { candidateId, jobId, side } },
      select: { direction: true },
    });
    return swipe?.direction === "RIGHT";
  }
}
