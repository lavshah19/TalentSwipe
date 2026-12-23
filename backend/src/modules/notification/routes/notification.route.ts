import { Router } from "express";
import { validateBody, validateQuery } from "../../../middleware/validate.js";
import { catchAsync } from "../../../utils/catchAsync.utils.js";
import authMiddleware from "../../../middleware/auth/authenticate.middleware.js";
import { authorize } from "../../../middleware/auth/rbac.middleware.js";
import { NotificationController } from "../controller/notification.controller.js";
import { listNotificationsQueryODT, markReadODT } from "../validator/notification.validator.js";

const router = Router();
router.use(authMiddleware());

/**
 * GET /api/notifications?unread=true: the newest 50 (only unread with unread=true).
 * 200 { notifications: { id, type, payload: { title, body, matchId?, jobId?, resumeId? },
 *        readAt, createdAt }[], unreadCount }
 * Live: the same rows arrive over Socket.IO as the "notification" event.
 */
router.get(
  "/",
  authorize("notification", "read"),
  validateQuery(listNotificationsQueryODT),
  catchAsync(NotificationController.list),
);

/** POST /api/notifications/read { ids: string[] } | { all: true } → 200 { updated: number } */
router.post(
  "/read",
  authorize("notification", "update"),
  validateBody(markReadODT),
  catchAsync(NotificationController.markRead),
);

export default router;
