import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import app from "../src/app";
import { prisma } from "../src/lib/prisma";
import { SystemRoleName } from "../src/constant/role";
import { CompanyService } from "../src/modules/company/services/company.service";
import { recruiterWithCompany, resetDb, signedInAs, userIdOf } from "./helpers";

type CompanyBody = {
  data: {
    company: { id: string; name: string; slug: string };
    isCompanyAdmin?: boolean;
  };
};
const companyOf = (res: request.Response) => (res.body as CompanyBody).data.company;

beforeEach(resetDb);

describe("POST /api/companies", () => {
  it("creates the company and makes the recruiter its admin", async () => {
    const agent = await signedInAs(SystemRoleName.RECRUITER, "admin@test.dev");
    const res = await agent
      .post("/api/companies")
      .send({ name: "Acme Café & Co.", website: "https://acme.dev", size: "SIZE_11_50" })
      .expect(201);

    expect(companyOf(res)).toMatchObject({ name: "Acme Café & Co.", slug: "acme-cafe-co" });
    const recruiter = await prisma.recruiterProfile.findUniqueOrThrow({
      where: { userId: await userIdOf("admin@test.dev") },
    });
    expect(recruiter).toMatchObject({ companyId: companyOf(res).id, isCompanyAdmin: true });
  });

  it("rejects a second company for the same recruiter", async () => {
    const { agent } = await recruiterWithCompany();
    await agent.post("/api/companies").send({ name: "Second" }).expect(409);
  });

  it("forbids job seekers", async () => {
    const agent = await signedInAs(SystemRoleName.JOB_SEEKER);
    const res = await agent.post("/api/companies").send({ name: "Acme" }).expect(403);
    // same { error } shape as every other error, so the frontend can show it
    expect(res.body).toEqual({ error: "You don't have permission to create company" });
  });

  it("requires sign-in", async () => {
    await request(app).post("/api/companies").send({ name: "Acme" }).expect(401);
  });

  it("validates the body", async () => {
    const agent = await signedInAs(SystemRoleName.RECRUITER);
    await agent.post("/api/companies").send({ name: "A" }).expect(422);
    await agent
      .post("/api/companies")
      .send({ name: "Acme", website: "javascript:alert(1)" })
      .expect(422);
    await agent.post("/api/companies").send({ name: "Acme", size: "HUGE" }).expect(422);
  });

  it("keeps slugs unique by adding a suffix", async () => {
    const { company: first } = await recruiterWithCompany("a@test.dev", "Acme");
    const { company: second } = await recruiterWithCompany("b@test.dev", "ACME");

    expect(first.slug).toBe("acme");
    expect(second.slug).toMatch(/^acme-[0-9a-f]{6}$/);
  });

  it("never hands out the slug 'me' (it would clash with /companies/me)", async () => {
    const { company } = await recruiterWithCompany("a@test.dev", "Me");
    expect(company.slug).toMatch(/^me-[0-9a-f]{6}$/);
  });
});

describe("GET /api/companies/me", () => {
  it("returns the recruiter's company and admin flag", async () => {
    const { agent, company } = await recruiterWithCompany();
    const res = await agent.get("/api/companies/me").expect(200);

    expect(companyOf(res).id).toBe(company.id);
    expect((res.body as CompanyBody).data.isCompanyAdmin).toBe(true);
  });

  it("asks a recruiter without a company to finish setup", async () => {
    const agent = await signedInAs(SystemRoleName.RECRUITER);
    const res = await agent.get("/api/companies/me").expect(403);
    expect(res.body).toEqual({ error: "Complete company setup" });
  });

  it("hides a soft-deleted company", async () => {
    const { agent, company } = await recruiterWithCompany();
    await prisma.company.update({ where: { id: company.id }, data: { deletedAt: new Date() } });
    await agent.get("/api/companies/me").expect(404);
  });
});

describe("PATCH /api/companies/me", () => {
  it("lets the company admin edit it, without changing the slug", async () => {
    const { agent } = await recruiterWithCompany();
    const res = await agent
      .patch("/api/companies/me")
      .send({ name: "Acme Labs", location: "Remote" })
      .expect(200);

    expect(companyOf(res)).toMatchObject({ name: "Acme Labs", slug: "acme" });
  });

  it("forbids a recruiter who isn't a company admin", async () => {
    const { company } = await recruiterWithCompany();
    const member = await signedInAs(SystemRoleName.RECRUITER, "member@test.dev");
    await prisma.recruiterProfile.create({
      data: {
        userId: await userIdOf("member@test.dev"),
        companyId: company.id,
        isCompanyAdmin: false,
      },
    });

    await member.patch("/api/companies/me").send({ name: "Hijacked" }).expect(403);
  });

  it("clears optional fields sent as null", async () => {
    const { agent } = await recruiterWithCompany();
    await agent.patch("/api/companies/me").send({ location: "Remote", size: "SIZE_1_10" }).expect(200);
    const res = await agent
      .patch("/api/companies/me")
      .send({ location: null, size: null })
      .expect(200);

    expect(companyOf(res)).toMatchObject({ location: null, size: null, name: "Acme" });
  });

  it("rejects an empty update", async () => {
    const { agent } = await recruiterWithCompany();
    await agent.patch("/api/companies/me").send({}).expect(422);
  });
});

describe("GET /api/companies/:slug", () => {
  it("returns a public summary without signing in", async () => {
    await recruiterWithCompany();
    const res = await request(app).get("/api/companies/acme").expect(200);
    const company = companyOf(res);

    expect(company).toMatchObject({ name: "Acme", slug: "acme" });
    expect(company).not.toHaveProperty("id");
    expect(company).not.toHaveProperty("deletedAt");
  });

  it("404s for an unknown or soft-deleted company", async () => {
    const { company } = await recruiterWithCompany();
    await request(app).get("/api/companies/nope").expect(404);

    await prisma.company.update({ where: { id: company.id }, data: { deletedAt: new Date() } });
    await request(app).get("/api/companies/acme").expect(404);
  });
});

describe("CompanyService.getRecruiterContext", () => {
  it("returns the ids every recruiter-side query is scoped by", async () => {
    const { company } = await recruiterWithCompany();
    const id = await userIdOf("admin@test.dev");
    const recruiter = await prisma.recruiterProfile.findUniqueOrThrow({ where: { userId: id } });

    expect(await CompanyService.getRecruiterContext(id)).toEqual({
      recruiterId: recruiter.id,
      companyId: company.id,
      isCompanyAdmin: true,
    });
  });
});
