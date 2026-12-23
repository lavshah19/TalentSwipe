import { env } from "./config/env";
import { logger } from "./config/logger";
import { prisma } from "./lib/prisma";
import { attachSocketServer } from "./lib/socket";
import { registerChatHandlers } from "./modules/chat/socket/chat.socket";
import { closeQueues } from "./queue/queues";
import app from "./app";

const server = app.listen(env.PORT, () => {
  logger.info(`Server listening on port ${env.PORT}`);
});
const sockets = attachSocketServer(server);
registerChatHandlers(sockets.io);

function shutdown(signal: string, code = 0) {
  logger.info(`${signal} received, shutting down`);
  // closes the sockets and the HTTP server (in-flight requests finish), then the DB and queues
  sockets
    .close()
    .then(() => Promise.all([prisma.$disconnect(), closeQueues()]))
    .catch((err: unknown) => {
      logger.error({ err }, "Error while shutting down");
      code = 1;
    })
    .finally(() => logger.flush(() => process.exit(code)));
  // force exit if connections don't drain
  setTimeout(() => process.exit(1), 10_000).unref();
}

process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("SIGINT", () => shutdown("SIGINT"));

process.on("unhandledRejection", (reason) => {
  logger.fatal({ err: reason }, "Unhandled rejection");
  shutdown("unhandledRejection", 1);
});
process.on("uncaughtException", (err) => {
  logger.fatal({ err }, "Uncaught exception");
  logger.flush(() => process.exit(1));
});
