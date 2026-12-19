import { logger } from "./config/logger";
import redis from "./config/redis";

// Background process: BullMQ consumers (resume parsing, embeddings) run here, never in the API.
// ponytail: stub until the first queue exists (T11/T12). The Redis connection keeps it alive and
// proves the worker can reach Redis; BullMQ will open its own connections.
redis.once("ready", () => logger.info("worker ready"));

function shutdown(signal: string) {
  logger.info(`${signal} received, shutting down worker`);
  redis
    .quit()
    .catch((err: unknown) => logger.error({ err }, "Error closing Redis"))
    .finally(() => logger.flush(() => process.exit(0)));
  setTimeout(() => process.exit(1), 10_000).unref();
}

process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("SIGINT", () => shutdown("SIGINT"));
