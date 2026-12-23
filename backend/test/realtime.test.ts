import jwt from "jsonwebtoken";
import request from "supertest";
import type { Socket } from "socket.io-client";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";
import app from "../src/app";
import { env } from "../src/config/env";
import { SystemRoleName } from "../src/constant/role";
import { NotificationService } from "../src/modules/notification/services/notification.service";
import { generateAccessToken } from "../src/utils/jwt";
import {
  confirmedCandidate,
  openJob,
  recruiterWithCompany,
  resetDb,
  signedInAs,
  userIdOf,
} from "./helpers";
import {
  connectAs,
  connectWithTicket,
  nextEvent,
  startSocketServer,
  ticketOf,
} from "./socket-client";

let server: Awaited<ReturnType<typeof startSocketServer>>;
let open: Socket[] = [];

beforeAll(async () => {
  server = await startSocketServer();
});
afterAll(() => server.close());
beforeEach(resetDb);
afterEach(() => {
  open.forEach((socket) => socket.close());
  open = [];
});

const keep = (socket: Socket) => (open.push(socket), socket);

describe("socket auth (ticket)", () => {
  it("connects with a fresh ticket", async () => {
    const agent = await signedInAs(SystemRoleName.JOB_SEEKER);
    expect(keep(await connectAs(server.url, agent)).connected).toBe(true);
  });

  it("rejects a missing, forged or expired ticket, and an access token used as a ticket", async () => {
    await signedInAs(SystemRoleName.JOB_SEEKER);
    const id = await userIdOf("job_seeker@test.dev");
    const expired = jwt.sign(
      { id, purpose: "socket", exp: Math.floor(Date.now() / 1000) - 10 },
      env.JWT_SECRET,
    );
    const forged = jwt.sign({ id, purpose: "socket" }, "not-the-secret");

    for (const ticket of ["", "garbage", forged, expired, generateAccessToken({ id })]) {
      await expect(connectWithTicket(server.url, ticket)).rejects.toThrow("UNAUTHORIZED");
    }
  });

  it("a ticket can't be used as an access token", async () => {
    const agent = await signedInAs(SystemRoleName.JOB_SEEKER);
    const ticket = await ticketOf(agent);
    await request(app).get("/api/auth/me").set("Cookie", `accessToken=${ticket}`).expect(403);
  });
});

describe("live notifications", () => {
  it("reach only their own user (also when created outside the API, e.g. by the worker)", async () => {
    const alice = keep(
      await connectAs(server.url, await signedInAs(SystemRoleName.JOB_SEEKER, "a@test.dev")),
    );
    const bob = keep(
      await connectAs(server.url, await signedInAs(SystemRoleName.JOB_SEEKER, "b@test.dev")),
    );
    const bobGot: unknown[] = [];
    bob.on("notification", (n) => bobGot.push(n));

    // NotificationService.create is exactly what the worker calls: row + Redis publish.
    const arrived = nextEvent<{ type: string; payload: { title: string } }>(alice, "notification");
    await NotificationService.create(await userIdOf("a@test.dev"), "RESUME_PROCESSED", {
      title: "Ready",
      body: "x",
    });

    expect(await arrived).toMatchObject({ type: "RESUME_PROCESSED", payload: { title: "Ready" } });
    await new Promise((r) => setTimeout(r, 200)); // give a wrong delivery time to show up
    expect(bobGot).toEqual([]);
  });

  it("a new match notifies both sides live", async () => {
    const { agent: recruiter } = await recruiterWithCompany();
    const jobId = await openJob(recruiter, "React Developer", ["React"]);
    const { agent: seeker, id: candidateId } = await confirmedCandidate("dev@test.dev", ["React"]);
    const seekerSocket = keep(await connectAs(server.url, seeker));
    const recruiterSocket = keep(await connectAs(server.url, recruiter));

    await seeker.post("/api/swipes").send({ jobId, direction: "RIGHT" }).expect(200);
    const both = Promise.all([
      nextEvent<{ type: string }>(seekerSocket, "notification"),
      nextEvent<{ type: string }>(recruiterSocket, "notification"),
    ]);
    await recruiter
      .post("/api/swipes")
      .send({ jobId, candidateId, direction: "RIGHT" })
      .expect(200);
    expect((await both).map((n) => n.type)).toEqual(["NEW_MATCH", "NEW_MATCH"]);
  });
});
