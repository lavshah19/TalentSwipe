import { beforeEach, describe, expect, it } from "vitest";
import { prisma } from "../src/lib/prisma";
import { SystemRoleName } from "../src/constant/role";
import { NotificationService } from "../src/modules/notification/services/notification.service";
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

describe("GET/POST /api/notifications", () => {
  const create = async (email: string, title: string) =>
    NotificationService.create(await userIdOf(email), "NEW_MATCH", { title, body: "x" });
  type Body = {
    data: { notifications: { id: string; payload: { title: string } }[]; unreadCount: number };
  };
  const listOf = (res: { body: unknown }) => (res.body as Body).data;

  it("lists my notifications newest first, with the unread count; marks some or all read", async () => {
    const me = await signedInAs(SystemRoleName.JOB_SEEKER, "me@test.dev");
    await signedInAs(SystemRoleName.JOB_SEEKER, "other@test.dev");
    const first = await create("me@test.dev", "first");
    await create("me@test.dev", "second");
    const theirs = await create("other@test.dev", "not mine");

    const all = listOf(await me.get("/api/notifications").expect(200));
    expect(all.notifications.map((n) => n.payload.title)).toEqual(["second", "first"]);
    expect(all.unreadCount).toBe(2);

    // someone else's id is ignored, not an error
    const res = await me
      .post("/api/notifications/read")
      .send({ ids: [first.id, theirs.id] })
      .expect(200);
    expect((res.body as { data: { updated: number } }).data.updated).toBe(1);
    expect(
      listOf(await me.get("/api/notifications?unread=true").expect(200)).notifications.map(
        (n) => n.payload.title,
      ),
    ).toEqual(["second"]);

    await me.post("/api/notifications/read").send({ all: true }).expect(200);
    expect(listOf(await me.get("/api/notifications").expect(200)).unreadCount).toBe(0);
    expect(await prisma.notification.count({ where: { readAt: null } })).toBe(1); // theirs untouched
  });

  it("422 for an empty or malformed body", async () => {
    const me = await signedInAs(SystemRoleName.JOB_SEEKER, "me@test.dev");
    await me.post("/api/notifications/read").send({}).expect(422);
    await me.post("/api/notifications/read").send({ ids: [] }).expect(422);
    await me.post("/api/notifications/read").send({ all: false }).expect(422);
  });
});
