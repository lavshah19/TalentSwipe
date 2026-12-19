import { beforeEach, describe, expect, it } from "vitest";
import { prisma } from "../src/lib/prisma";
import { SystemRoleName } from "../src/constant/role";
import { resetDb, signedInAs, userIdOf } from "./helpers";

beforeEach(resetDb);

describe("Notification", () => {
  it("is deleted with its user", async () => {
    await signedInAs(SystemRoleName.JOB_SEEKER, "n@test.dev");
    const id = await userIdOf("n@test.dev");
    await prisma.notification.create({
      data: {
        userId: id,
        type: "NEW_MATCH",
        payload: { title: "It's a match!", body: "Acme liked you" },
      },
    });

    await prisma.user.delete({ where: { id } });
    expect(await prisma.notification.count()).toBe(0);
  });
});
