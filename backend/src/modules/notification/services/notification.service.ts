import type { NotificationType } from "../../../generated/prisma/client.js";
import { publishToUser } from "../../../lib/realtime.js";
import { NotificationRepository } from "../repository/notification.repository.js";
import type { MarkReadInput } from "../validator/notification.validator.js";

// What every notification carries, plus the ids the UI needs to link to the right page.
export interface NotificationPayload {
  title: string;
  body: string;
  resumeId?: string;
  matchId?: string;
  jobId?: string;
}

export const NOTIFICATION_EVENT = "notification";

export class NotificationService {
  // Saves the row, then pushes it to the user's open tabs (works from the worker too: the push
  // goes through Redis). Offline users see it in GET /api/notifications.
  static async create(userId: string, type: NotificationType, payload: NotificationPayload) {
    const notification = await NotificationRepository.create(userId, type, { ...payload });
    await publishToUser(userId, NOTIFICATION_EVENT, notification);
    return notification;
  }

  static async createForEach(
    userIds: string[],
    type: NotificationType,
    payload: NotificationPayload,
  ) {
    await Promise.all(userIds.map((userId) => NotificationService.create(userId, type, payload)));
  }

  static async listMine(userId: string, unreadOnly: boolean) {
    const [notifications, unreadCount] = await Promise.all([
      NotificationRepository.list(userId, unreadOnly),
      NotificationRepository.countUnread(userId),
    ]);
    return { notifications, unreadCount };
  }

  static async markRead(userId: string, input: MarkReadInput) {
    return {
      updated: await NotificationRepository.markRead(
        userId,
        "ids" in input ? input.ids : undefined,
      ),
    };
  }
}
