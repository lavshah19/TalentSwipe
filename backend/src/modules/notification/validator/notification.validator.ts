import { z } from "zod";

export const listNotificationsQueryODT = z.object({
  unread: z
    .enum(["true", "false"])
    .optional()
    .transform((v) => v === "true"),
});

// Mark some ({ ids }) or every unread notification ({ all: true }) as read.
export const markReadODT = z.union([
  z.object({ ids: z.array(z.uuid("Invalid notification id")).min(1).max(100) }),
  z.object({ all: z.literal(true) }),
]);

export type ListNotificationsQuery = z.infer<typeof listNotificationsQueryODT>;
export type MarkReadInput = z.infer<typeof markReadODT>;
