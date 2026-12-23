import { prisma } from "../../../lib/prisma.js";
import type { NotificationType, Prisma } from "../../../generated/prisma/client.js";

const PAGE_SIZE = 50;

export class NotificationRepository {
  static async create(userId: string, type: NotificationType, payload: Prisma.InputJsonObject) {
    return prisma.notification.create({ data: { userId, type, payload } });
  }

  // ponytail: newest 50, no cursor. The bell shows recent ones; add a cursor if a history page appears.
  static async list(userId: string, unreadOnly: boolean) {
    return prisma.notification.findMany({
      where: { userId, ...(unreadOnly && { readAt: null }) },
      orderBy: { createdAt: "desc" },
      take: PAGE_SIZE,
    });
  }

  static async countUnread(userId: string) {
    return prisma.notification.count({ where: { userId, readAt: null } });
  }

  // `ids` undefined = all of the user's unread notifications. Scoped by userId, so someone
  // else's ids are simply not updated.
  static async markRead(userId: string, ids?: string[]) {
    const { count } = await prisma.notification.updateMany({
      where: { userId, readAt: null, ...(ids && { id: { in: ids } }) },
      data: { readAt: new Date() },
    });
    return count;
  }
}
