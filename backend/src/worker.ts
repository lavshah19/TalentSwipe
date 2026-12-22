import { logger } from "./config/logger";
import { prisma } from "./lib/prisma";
import { startWorkers } from "./queue/startWorkers";
import { assertAiConfigured } from "./ai/models";

// Background process: every BullMQ consumer runs here, never in the API (no LLM calls on the
// request path). Same image as the API, different entrypoint.
try {
  assertAiConfigured();
} catch (err) {
  // stderr + exit now, like env.ts: the logger writes asynchronously and workers must not start
  // eslint-disable-next-line no-console -- boot error, before anything else runs
  console.error((err as Error).message);
  process.exit(1);
}
const workers = startWorkers();
void Promise.all(workers.map((w) => w.waitUntilReady())).then(() =>
  logger.info({ queues: workers.map((w) => w.name) }, "worker ready"),
);

async function shutdown(signal: string, code = 0) {
  logger.info(`${signal} received, finishing in-flight jobs`);
  // force exit if a job hangs longer than Docker's stop timeout allows
  setTimeout(() => process.exit(1), 25_000).unref();
  try {
    // close() without `force` waits for running jobs to finish and takes no new ones
    await Promise.all(workers.map((w) => w.close()));
    await prisma.$disconnect();
  } catch (err) {
    logger.error({ err }, "Error during worker shutdown");
    code = 1;
  }
  logger.flush(() => process.exit(code));
}

process.on("SIGTERM", () => void shutdown("SIGTERM"));
process.on("SIGINT", () => void shutdown("SIGINT"));
process.on("unhandledRejection", (reason) => {
  logger.fatal({ err: reason }, "Unhandled rejection");
  void shutdown("unhandledRejection", 1);
});
