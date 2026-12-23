import { env } from "../config/env.js";
import { logger } from "../config/logger.js";
import redis from "../config/redis.js";

// Any process (API or worker) can push an event to a user's open browser tabs: it publishes to
// Redis, and every API instance relays it to the `user:<id>` socket room (lib/socket.ts).
// Pub/sub channels are shared by the whole Redis server (not per db), hence the env in the name.
export const NOTIFY_CHANNEL = `talentswipe:${env.NODE_ENV}:notify`;

export interface UserEvent {
  userId: string;
  event: string;
  data: unknown;
}

export const userRoom = (userId: string) => `user:${userId}`;

// Best effort: the change behind the event is already saved, and the client refetches on
// reconnect, so a failed publish is logged, never thrown.
export async function publishToUser(userId: string, event: string, data: unknown) {
  try {
    await redis.publish(
      NOTIFY_CHANNEL,
      JSON.stringify({ userId, event, data } satisfies UserEvent),
    );
  } catch (err) {
    logger.error({ err, userId, event }, "Could not publish realtime event");
  }
}
