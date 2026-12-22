import type { NotificationType } from "../../../generated/prisma/client.js";
import { NotificationRepository } from "../repository/notification.repository.js";

// What every notification carries, plus the ids the UI needs to link to the right page.
export interface NotificationPayload {
  title: string;
  body: string;
  resumeId?: string;
  matchId?: string;
  jobId?: string;
}

export class NotificationService {
  // ponytail: stores the row only. T20 adds redis.publish("notify", ...) here so the browser
  // gets it live over Socket.IO; until then the UI can read it with GET /api/notifications (T20).
  static async create(userId: string, type: NotificationType, payload: NotificationPayload) {
    return NotificationRepository.create(userId, type, { ...payload });
  }

  static async createForEach(
    userIds: string[],
    type: NotificationType,
    payload: NotificationPayload,
  ) {
    await Promise.all(userIds.map((userId) => NotificationService.create(userId, type, payload)));
  }
}
