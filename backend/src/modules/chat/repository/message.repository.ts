import { prisma } from "../../../lib/prisma.js";

export const messageSelect = {
  id: true,
  matchId: true,
  senderId: true,
  body: true,
  readAt: true,
  createdAt: true,
} as const;

export class MessageRepository {
  // The message and the match's inbox timestamp change together.
  static async create(matchId: string, senderId: string, body: string) {
    const [message] = await prisma.$transaction([
      prisma.message.create({ data: { matchId, senderId, body }, select: messageSelect }),
      prisma.match.update({ where: { id: matchId }, data: { lastMessageAt: new Date() } }),
    ]);
    return message;
  }

  // Newest first. Ordered by (createdAt, id) so two messages in the same millisecond still have a
  // fixed order; the cursor is the last message id of the previous page.
  static async page(matchId: string, limit: number, cursor?: string) {
    return prisma.message.findMany({
      where: { matchId, deletedAt: null },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: limit + 1, // one extra tells us whether there's another page
      ...(cursor && { cursor: { id: cursor }, skip: 1 }),
      select: messageSelect,
    });
  }

  // Everything the other side sent up to (and including) `upToMessageId` is now read by `readerId`.
  static async markRead(matchId: string, readerId: string, upToMessageId: string) {
    const upTo = await prisma.message.findFirst({
      where: { id: upToMessageId, matchId },
      select: { createdAt: true },
    });
    if (!upTo) return 0;
    const { count } = await prisma.message.updateMany({
      where: {
        matchId,
        readAt: null,
        createdAt: { lte: upTo.createdAt },
        OR: [{ senderId: { not: readerId } }, { senderId: null }],
      },
      data: { readAt: new Date() },
    });
    return count;
  }
}
