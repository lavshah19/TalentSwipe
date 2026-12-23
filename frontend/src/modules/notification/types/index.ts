// Mirrors a row of GET /api/notifications, also pushed live as the socket "notification" event.
export type NotificationType = "RESUME_PROCESSED" | "RESUME_FAILED" | "NEW_MATCH" | "NEW_MESSAGE" | "STAGE_CHANGED";

export interface AppNotification {
  id: string;
  type: NotificationType;
  payload: { title: string; body: string; resumeId?: string; matchId?: string; jobId?: string };
  readAt: string | null;
  createdAt: string;
}

export const NOTIFICATION_EVENT = "notification";
