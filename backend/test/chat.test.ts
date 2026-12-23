import type TestAgent from "supertest/lib/agent";
import type { Socket } from "socket.io-client";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { prisma } from "../src/lib/prisma";
import { confirmedCandidate, openJob, recruiterWithCompany, resetDb } from "./helpers";
import { connectAs, nextEvent, startSocketServer } from "./socket-client";

interface Message {
  id: string;
  matchId: string;
  senderId: string;
  body: string;
  readAt: string | null;
  clientId?: string;
}
type Ack = { ok: true; message?: Message; updated?: number } | { ok: false; error: string };

let server: Awaited<ReturnType<typeof startSocketServer>>;
let open: Socket[] = [];
let seeker: TestAgent;
let recruiter: TestAgent;
let matchId: string;

const emit = (socket: Socket, event: string, payload: object) =>
  socket.timeout(3000).emitWithAck(event, payload) as Promise<Ack>;
const connect = async (agent: TestAgent) => {
  const socket = await connectAs(server.url, agent);
  open.push(socket);
  return socket;
};
async function joined(agent: TestAgent) {
  const socket = await connect(agent);
  expect(await emit(socket, "chat:join", { matchId })).toEqual({ ok: true });
  return socket;
}
const send = (socket: Socket, body: string, clientId?: string) =>
  emit(socket, "message:send", { matchId, body, clientId });
const historyOf = (res: { body: unknown }) =>
  (res.body as { data: { messages: Message[]; nextCursor: string | null } }).data;

beforeAll(async () => {
  server = await startSocketServer();
});
afterAll(() => server.close());
afterEach(() => {
  open.forEach((socket) => socket.close());
  open = [];
});

beforeEach(async () => {
  await resetDb();
  ({ agent: recruiter } = await recruiterWithCompany());
  const jobId = await openJob(recruiter, "React Developer", ["React"]);
  let candidateId: string;
  ({ agent: seeker, id: candidateId } = await confirmedCandidate("dev@test.dev", ["React"]));
  await seeker.post("/api/swipes").send({ jobId, direction: "RIGHT" }).expect(200);
  const res = await recruiter
    .post("/api/swipes")
    .send({ jobId, candidateId, direction: "RIGHT" })
    .expect(200);
  matchId = (res.body as { data: { matchId: string } }).data.matchId;
  await prisma.notification.deleteMany(); // the NEW_MATCH ones
});

describe("chat over sockets", () => {
  it("two clients exchange messages in under a second; the sender's clientId comes back", async () => {
    const candidateSocket = await joined(seeker);
    const recruiterSocket = await joined(recruiter);

    const started = Date.now();
    const arrived = nextEvent<Message>(recruiterSocket, "message:new");
    const ack = await send(candidateSocket, "  Hi, is the role still open?  ", "tmp-1");
    const message = await arrived;

    expect(Date.now() - started).toBeLessThan(1000);
    expect(ack).toMatchObject({ ok: true, message: { body: "Hi, is the role still open?" } }); // trimmed
    expect(message).toMatchObject({
      matchId,
      body: "Hi, is the role still open?",
      clientId: "tmp-1",
    });

    const reply = nextEvent<Message>(candidateSocket, "message:new");
    await send(recruiterSocket, "Yes! When can you talk?");
    expect((await reply).body).toBe("Yes! When can you talk?");
    expect(
      (await prisma.match.findUniqueOrThrow({ where: { id: matchId } })).lastMessageAt,
    ).not.toBeNull();
  });

  it("notifies a recipient only when they aren't in the conversation", async () => {
    const candidateSocket = await joined(seeker);
    const recruiterSocket = await connect(recruiter); // online, but not in this chat

    const bell = nextEvent<{ type: string; payload: { body: string; matchId: string } }>(
      recruiterSocket,
      "notification",
    );
    await send(candidateSocket, "Hello");
    expect(await bell).toMatchObject({ type: "NEW_MESSAGE", payload: { body: "Hello", matchId } });

    await emit(recruiterSocket, "chat:join", { matchId });
    await send(candidateSocket, "Still there?");
    expect(await prisma.notification.count()).toBe(1); // the recruiter was in the room this time
  });

  it("rejects non-participants (join, send, history)", async () => {
    const { agent: outsider } = await confirmedCandidate("other@test.dev", ["React"]);
    const { agent: otherRecruiter } = await recruiterWithCompany(
      "other-admin@test.dev",
      "Other Co",
    );
    for (const agent of [outsider, otherRecruiter]) {
      const socket = await connect(agent);
      expect(await emit(socket, "chat:join", { matchId })).toEqual({
        ok: false,
        error: "Match not found",
      });
      expect(await send(socket, "let me in")).toEqual({ ok: false, error: "Match not found" });
      await agent.get(`/api/matches/${matchId}/messages`).expect(404);
    }
    expect(await prisma.message.count()).toBe(0);
  });

  it("a rejected or withdrawn match is read-only", async () => {
    const socket = await joined(seeker);
    await send(socket, "before");
    for (const stage of ["REJECTED", "WITHDRAWN"] as const) {
      await prisma.match.update({ where: { id: matchId }, data: { stage } });
      expect(await send(socket, "after")).toEqual({
        ok: false,
        error: "This conversation is closed",
      });
    }
    expect(
      historyOf(await seeker.get(`/api/matches/${matchId}/messages`).expect(200)).messages,
    ).toHaveLength(1);
  });

  it("validates the body and rate-limits to 20 messages per 10 seconds", async () => {
    const socket = await joined(seeker);
    expect(await send(socket, "   ")).toEqual({ ok: false, error: "Message is empty" });
    expect((await send(socket, "x".repeat(4001))).ok).toBe(false);

    for (let i = 0; i < 20; i++) expect((await send(socket, `m${i}`)).ok).toBe(true);
    const limited = await send(socket, "one too many");
    expect(limited.ok).toBe(false);
    expect(!limited.ok && limited.error).toContain("too fast");
  });

  it("message:read marks the other side's messages read and tells the room", async () => {
    const candidateSocket = await joined(seeker);
    const recruiterSocket = await joined(recruiter);
    const first = await send(candidateSocket, "one");
    const second = await send(candidateSocket, "two");
    const mine = await send(recruiterSocket, "mine");
    if (!first.ok || !second.ok || !mine.ok) throw new Error("send failed");

    const receipt = nextEvent<{ readerId: string }>(candidateSocket, "message:read");
    expect(
      await emit(recruiterSocket, "message:read", { matchId, upToMessageId: mine.message!.id }),
    ).toEqual({ ok: true, updated: 2 });
    await receipt;
    const rows = await prisma.message.findMany({ orderBy: { createdAt: "asc" } });
    expect(rows.map((m) => [m.body, m.readAt !== null])).toEqual([
      ["one", true],
      ["two", true],
      ["mine", false],
    ]);
  });
});

describe("GET /api/matches/:id/messages", () => {
  it("pages newest first in a stable order, even for messages in the same millisecond", async () => {
    const userId = (
      await prisma.match.findUniqueOrThrow({ where: { id: matchId }, include: { candidate: true } })
    ).candidate.userId;
    const sameMoment = new Date("2026-12-01T10:00:00.000Z");
    for (let i = 1; i <= 5; i++) {
      await prisma.message.create({
        data: { matchId, senderId: userId, body: `m${i}`, createdAt: sameMoment },
      });
    }

    const seen: string[] = [];
    let cursor: string | null = null;
    do {
      const query: string = cursor ? `?limit=2&cursor=${cursor}` : "?limit=2";
      const page = historyOf(
        await seeker.get(`/api/matches/${matchId}/messages${query}`).expect(200),
      );
      seen.push(...page.messages.map((m) => m.body));
      cursor = page.nextCursor;
    } while (cursor);

    expect(seen).toEqual(["m5", "m4", "m3", "m2", "m1"]); // uuid v7 ids break the tie in order
  });
});
