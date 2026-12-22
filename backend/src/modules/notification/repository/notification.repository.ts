import { prisma } from "../../../lib/prisma.js";
import type { NotificationType, Prisma } from "../../../generated/prisma/client.js";

export class NotificationRepository {
  static async create(userId: string, type: NotificationType, payload: Prisma.InputJsonObject) {
    return prisma.notification.create({ data: { userId, type, payload } });
  }
}
