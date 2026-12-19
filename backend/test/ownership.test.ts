import { beforeEach, describe, expect, it } from "vitest";
import { prisma } from "../src/lib/prisma";
import { SystemRoleName } from "../src/constant/role";
import { getCandidateId } from "../src/utils/ownership";
import { resetDb, signedInAs } from "./helpers";

const userId = async (email: string) =>
  (await prisma.user.findUniqueOrThrow({ where: { email }, select: { id: true } })).id;

beforeEach(resetDb);

describe("getCandidateId", () => {
  it("returns the profile id created at sign-up", async () => {
    await signedInAs(SystemRoleName.JOB_SEEKER, "seeker@test.dev");
    const id = await userId("seeker@test.dev");
    const profile = await prisma.candidateProfile.findUniqueOrThrow({ where: { userId: id } });

    expect(await getCandidateId(id)).toBe(profile.id);
  });

  it("throws 404 for a user with no candidate profile (e.g. a recruiter)", async () => {
    await signedInAs(SystemRoleName.RECRUITER, "rec2@test.dev");
    await expect(getCandidateId(await userId("rec2@test.dev"))).rejects.toMatchObject({
      status: 404,
    });
  });
});

describe("Notification", () => {
  it("is deleted with its user", async () => {
    await signedInAs(SystemRoleName.JOB_SEEKER, "n@test.dev");
    const id = await userId("n@test.dev");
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
