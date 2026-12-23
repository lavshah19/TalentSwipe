import type { Server as HttpServer } from "node:http";
import { Server, type DefaultEventsMap, type Socket } from "socket.io";
import { env } from "../config/env.js";
import { logger } from "../config/logger.js";
import redis from "../config/redis.js";
import { verifySocketTicket } from "../utils/jwt.js";
import { NOTIFY_CHANNEL, userRoom, type UserEvent } from "./realtime.js";

export interface SocketData {
  userId: string;
}
// Events are validated by their handlers (zod), so the default untyped event maps are used.
export type AppServer = Server<DefaultEventsMap, DefaultEventsMap, DefaultEventsMap, SocketData>;
export type AppSocket = Socket<DefaultEventsMap, DefaultEventsMap, DefaultEventsMap, SocketData>;

// TECHNICAL_ARCHITECTURE §5: same port as the API, path /socket.io. The client gets a ticket
// from GET /api/auth/socket-ticket and connects with `auth: { ticket }`.
export function attachSocketServer(httpServer: HttpServer) {
  const io = new Server<DefaultEventsMap, DefaultEventsMap, DefaultEventsMap, SocketData>(
    httpServer,
    {
      cors: { origin: env.CORS_ORIGIN.length ? env.CORS_ORIGIN : false, credentials: true },
    },
  );

  io.use((socket, next) => {
    try {
      const { ticket } = socket.handshake.auth as { ticket?: unknown };
      if (typeof ticket !== "string") throw new Error("missing ticket");
      socket.data.userId = verifySocketTicket(ticket).id;
      next();
    } catch {
      next(new Error("UNAUTHORIZED")); // the client sees a connect_error
    }
  });

  io.on("connection", (socket) => {
    void socket.join(userRoom(socket.data.userId));
  });

  // A subscribed ioredis connection can't run other commands, so it gets its own connection.
  // ponytail: one relay per API instance; with several instances behind a load balancer, switch
  // to @socket.io/redis-adapter (Phase 5) so rooms work across instances.
  const subscriber = redis.duplicate();
  const ready = subscriber.subscribe(NOTIFY_CHANNEL);
  subscriber.on("message", (_channel, message) => {
    try {
      const { userId, event, data } = JSON.parse(message) as UserEvent;
      io.to(userRoom(userId)).emit(event, data);
    } catch (err) {
      logger.error({ err }, "Bad realtime message");
    }
  });

  return {
    io,
    ready, // resolves once relaying works (tests await it)
    // Closes every socket and the HTTP server itself, then the Redis subscriber.
    close: () =>
      new Promise<void>((resolve) => {
        void io.close(() => {
          subscriber.disconnect();
          resolve();
        });
      }),
  };
}
