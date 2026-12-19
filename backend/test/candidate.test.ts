import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import app from "../src/app";
import { prisma } from "../src/lib/prisma";
import { SystemRoleName } from "../src/constant/role";
import { CandidateService } from "../src/modules/candidate/services/candidate.service";
import { SkillService } from "../src/modules/skill/services/skill.service";
import { resetDb, signedInAs, userIdOf } from "./helpers";

type Profile = {
  id: string;
  headline: string | null;
  location: string | null;
  openToWork: boolean;
  preferredWorkMode: string | null;
  yearsOfExperience: number | null;
  skills: { slug: string; yearsOfExperience: number | null; source: string }[];
  experiences: { title: string }[];
  educations: unknown[];
  activeResume: unknown;
  latestResume: { fileName: string; status: string } | null;
};
const profileOf = (res: request.Response) =>
  (res.body as { data: { profile: Profile } }).data.profile;

beforeEach(resetDb);

describe("GET /api/candidates/me", () => {
  it("returns the empty profile created at sign-up", async () => {
    const agent = await signedInAs(SystemRoleName.JOB_SEEKER);
    const profile = profileOf(await agent.get("/api/candidates/me").expect(200));

    expect(profile).toMatchObject({
      headline: null,
      openToWork: true,
      skills: [],
      experiences: [],
      educations: [],
      activeResume: null,
      latestResume: null,
    });
  });

  it("includes skills, experiences and the latest resume", async () => {
    const agent = await signedInAs(SystemRoleName.JOB_SEEKER, "s@test.dev");
    const candidateId = await CandidateService.getCandidateId(await userIdOf("s@test.dev"));
    const [react] = await SkillService.upsertSkills(["React"]);
    await prisma.candidateProfile.update({
      where: { id: candidateId },
      data: {
        yearsOfExperience: 4.5,
        skills: { create: { skillId: react.id, yearsOfExperience: 3 } },
        experiences: {
          create: [
            {
              company: "Old Co",
              title: "Junior Dev",
              startDate: new Date("2019-01-01"),
              endDate: new Date("2021-01-01"),
            },
            { company: "Acme", title: "Frontend Engineer", startDate: new Date("2021-02-01") }, // current
          ],
        },
        resumes: {
          create: [
            {
              s3Key: "r/1.pdf",
              fileName: "old.pdf",
              mimeType: "application/pdf",
              sizeBytes: 1,
              status: "PROCESSED",
              createdAt: new Date("2026-01-01"),
            },
            {
              s3Key: "r/2.pdf",
              fileName: "new.pdf",
              mimeType: "application/pdf",
              sizeBytes: 1,
              status: "PROCESSING",
            },
          ],
        },
      },
    });

    const profile = profileOf(await agent.get("/api/candidates/me").expect(200));
    expect(profile.yearsOfExperience).toBe(4.5);
    expect(profile.skills).toEqual([
      expect.objectContaining({ slug: "react", yearsOfExperience: 3, source: "AI" }),
    ]);
    expect(profile.experiences.map((e) => e.title)).toEqual(["Frontend Engineer", "Junior Dev"]);
    expect(profile.latestResume).toMatchObject({ fileName: "new.pdf", status: "PROCESSING" });
  });

  it("404s for a recruiter, 401 when signed out", async () => {
    const recruiter = await signedInAs(SystemRoleName.RECRUITER);
    await recruiter.get("/api/candidates/me").expect(404);
    await request(app).get("/api/candidates/me").expect(401);
  });
});

describe("PATCH /api/candidates/me", () => {
  it("updates the basics, and null clears a field", async () => {
    const agent = await signedInAs(SystemRoleName.JOB_SEEKER);
    await agent
      .patch("/api/candidates/me")
      .send({ headline: "Frontend dev", location: "Kathmandu", preferredWorkMode: "REMOTE" })
      .expect(200);

    const res = await agent
      .patch("/api/candidates/me")
      .send({ location: null, openToWork: false })
      .expect(200);
    expect(profileOf(res)).toMatchObject({
      headline: "Frontend dev",
      location: null,
      preferredWorkMode: "REMOTE",
      openToWork: false,
    });
  });

  it("rejects invalid and empty updates", async () => {
    const agent = await signedInAs(SystemRoleName.JOB_SEEKER);
    await agent.patch("/api/candidates/me").send({}).expect(422);
    await agent.patch("/api/candidates/me").send({ preferredWorkMode: "MOON" }).expect(422);
    await agent
      .patch("/api/candidates/me")
      .send({ headline: "x".repeat(201) })
      .expect(422);
    // fields that change through resume confirm (T13) are not editable here
    const res = await agent
      .patch("/api/candidates/me")
      .send({ headline: "ok", userId: "someone-else" })
      .expect(200);
    expect(profileOf(res).headline).toBe("ok");
  });

  it("is forbidden for recruiters", async () => {
    const recruiter = await signedInAs(SystemRoleName.RECRUITER);
    await recruiter.patch("/api/candidates/me").send({ headline: "x" }).expect(403);
  });
});

describe("CandidateService.getCandidateId", () => {
  it("returns the profile id created at sign-up, 404 for a recruiter", async () => {
    await signedInAs(SystemRoleName.JOB_SEEKER, "seeker@test.dev");
    await signedInAs(SystemRoleName.RECRUITER, "rec@test.dev");
    const seekerId = await userIdOf("seeker@test.dev");
    const profile = await prisma.candidateProfile.findUniqueOrThrow({
      where: { userId: seekerId },
    });

    expect(await CandidateService.getCandidateId(seekerId)).toBe(profile.id);
    await expect(
      CandidateService.getCandidateId(await userIdOf("rec@test.dev")),
    ).rejects.toMatchObject({ status: 404 });
  });
});
