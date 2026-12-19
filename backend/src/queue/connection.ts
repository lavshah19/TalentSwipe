import type { ConnectionOptions } from "bullmq";
import { env } from "../config/env";

// BullMQ opens its own Redis connections from these options (one per Queue/Worker) and closes
// them on close(). maxRetriesPerRequest: null is required for workers' blocking commands.
export const queueConnection: ConnectionOptions = {
  url: env.REDIS_URL,
  maxRetriesPerRequest: null,
};
