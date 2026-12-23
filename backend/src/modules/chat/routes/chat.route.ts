import { Router } from "express";
import { validateParams, validateQuery } from "../../../middleware/validate.js";
import { catchAsync } from "../../../utils/catchAsync.utils.js";
import authMiddleware from "../../../middleware/auth/authenticate.middleware.js";
import { authorize } from "../../../middleware/auth/rbac.middleware.js";
import { matchIdParamsODT } from "../../match/validator/match.validator.js";
import { ChatController } from "../controller/chat.controller.js";
import { historyQueryODT } from "../validator/chat.validator.js";

// Mounted at /api/matches (the conversation belongs to the match). Sending happens over the
// socket: chat:join { matchId } → message:send { matchId, body, clientId } (see chat.socket.ts).
export const chatRouter = Router();
chatRouter.use(authMiddleware());

/**
 * GET /api/matches/:id/messages?cursor=&limit=30: newest first; pass nextCursor for older ones.
 * 200 { messages: { id, matchId, senderId, body, readAt, createdAt }[], nextCursor: string | null }
 * 404 not a participant. Still readable after the match is rejected/withdrawn.
 */
chatRouter.get(
  "/:id/messages",
  authorize("message", "read"),
  validateParams(matchIdParamsODT),
  validateQuery(historyQueryODT),
  catchAsync(ChatController.history),
);
