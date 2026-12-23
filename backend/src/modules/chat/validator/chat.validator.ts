import { z } from "zod";
import { HISTORY_PAGE_SIZE, MESSAGE_MAX_CHARS } from "../constant/chatLimits.js";

const matchId = z.uuid("Invalid match id");

export const joinChatODT = z.object({ matchId });
export const sendMessageODT = z.object({
  matchId,
  body: z.string().trim().min(1, "Message is empty").max(MESSAGE_MAX_CHARS),
  clientId: z.string().max(100).optional(), // echoed back so the client can dedupe its optimistic copy
});
export const readMessagesODT = z.object({ matchId, upToMessageId: z.uuid("Invalid message id") });

export const historyQueryODT = z.object({
  cursor: z.uuid("Invalid cursor").optional(),
  limit: z.coerce.number().int().min(1).max(100).default(HISTORY_PAGE_SIZE),
});

export type SendMessageInput = z.infer<typeof sendMessageODT>;
export type HistoryQuery = z.infer<typeof historyQueryODT>;
