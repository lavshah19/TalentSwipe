import { HttpError } from "http-errors";
import type { ZodType } from "zod";
import { logger } from "../../../config/logger.js";
import type { AppServer, AppSocket } from "../../../lib/socket.js";
import { matchRoom } from "../constant/chatLimits.js";
import { ChatService } from "../services/chat.service.js";
import { joinChatODT, readMessagesODT, sendMessageODT } from "../validator/chat.validator.js";

type Ack = (response: { ok: true; [key: string]: unknown } | { ok: false; error: string }) => void;

// Validates the payload, runs the handler, and always answers the ack: { ok: true, ... } or
// { ok: false, error } with a user-safe message (unexpected errors are logged, not leaked).
function handle<T>(
  socket: AppSocket,
  event: string,
  schema: ZodType<T>,
  run: (input: T) => Promise<object>,
) {
  socket.on(event, async (payload: unknown, ack?: unknown) => {
    const reply: Ack = typeof ack === "function" ? (ack as Ack) : () => undefined;
    const parsed = schema.safeParse(payload);
    if (!parsed.success)
      return reply({ ok: false, error: parsed.error.issues[0]?.message ?? "Invalid data" });
    try {
      reply({ ok: true, ...(await run(parsed.data)) });
    } catch (err) {
      if (err instanceof HttpError && err.expose) return reply({ ok: false, error: err.message });
      logger.error({ err, event, userId: socket.data.userId }, "Chat event failed");
      reply({ ok: false, error: "Something went wrong" });
    }
  });
}

export function registerChatHandlers(io: AppServer) {
  const room = (matchId: string) => io.in(matchRoom(matchId));

  io.on("connection", (socket) => {
    const { userId } = socket.data;

    handle(socket, "chat:join", joinChatODT, async ({ matchId }) => {
      await ChatService.assertParticipant(userId, matchId);
      await socket.join(matchRoom(matchId));
      return {};
    });

    handle(socket, "chat:leave", joinChatODT, async ({ matchId }) => {
      await socket.leave(matchRoom(matchId));
      return {};
    });

    handle(socket, "message:send", sendMessageODT, async (input) => {
      const { message, recipients } = await ChatService.send(userId, input);
      room(input.matchId).emit("message:new", { ...message, clientId: input.clientId });

      // ponytail: room membership of this API instance only; fine with one instance (§10.3).
      const present = new Set((await room(input.matchId).fetchSockets()).map((s) => s.data.userId));
      const away = recipients.filter((id) => !present.has(id));
      if (away.length) await ChatService.notifyNewMessage(away, input.matchId, message.body);
      return { message };
    });

    handle(socket, "message:read", readMessagesODT, async ({ matchId, upToMessageId }) => {
      const updated = await ChatService.markRead(userId, matchId, upToMessageId);
      if (updated) room(matchId).emit("message:read", { matchId, readerId: userId, upToMessageId });
      return { updated };
    });
  });
}
