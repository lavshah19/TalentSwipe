import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import app from "../src/app";
import { prisma } from "../src/lib/prisma";
import { SystemRoleName } from "../src/constant/role";
import { SkillService } from "../src/modules/skill/services/skill.service";
import { normalizeSkill } from "../src/modules/skill/utils/normalizeSkill";
import { resetDb, signedInAs } from "./helpers";

type SkillsBody = { data: { skills: { name: string; slug: string }[] } };
const slugsOf = (res: request.Response) => (res.body as SkillsBody).data.skills.map((s) => s.slug);

describe("normalizeSkill", () => {
  it.each([
    ["Node.js", "nodejs", "Node.js"],
    ["node js", "nodejs", "Node.js"],
    ["NodeJS", "nodejs", "Node.js"],
    ["node", "nodejs", "Node.js"],
    ["  ReactJS ", "react", "React"],
    ["JS", "javascript", "JavaScript"],
    ["ts", "typescript", "TypeScript"],
    ["Postgres", "postgresql", "PostgreSQL"],
    ["k8s", "kubernetes", "Kubernetes"],
    ["Golang", "go", "Go"],
    [".NET", "dotnet", ".NET"],
    ["C++", "cplusplus", "C++"],
    ["c#", "csharp", "C#"],
    ["C", "c", "C"],
    ["Machine   Learning", "machinelearning", "Machine Learning"], // unknown: keeps the user's spelling
    ["Café Design", "cafedesign", "Café Design"],
  ])("%j → %s", (input, slug, name) => {
    expect(normalizeSkill(input)).toEqual({ slug, name });
  });

  it.each(["", "   ", "---", "..."])("%j → null", (input) => {
    expect(normalizeSkill(input)).toBeNull();
  });
});

describe("SkillService.upsertSkills", () => {
  beforeEach(resetDb);

  it("creates each skill once and returns them in input order", async () => {
    const skills = await SkillService.upsertSkills([
      "TypeScript",
      "Node.js",
      "node js",
      "ts",
      "  ",
    ]);

    expect(skills.map((s) => s.slug)).toEqual(["typescript", "nodejs"]);
    expect(await prisma.skill.count()).toBe(2);
  });

  it("reuses existing rows instead of duplicating them", async () => {
    const [first] = await SkillService.upsertSkills(["React"]);
    const [again] = await SkillService.upsertSkills(["reactjs"]);

    expect(again.id).toBe(first.id);
    expect(await prisma.skill.count()).toBe(1);
  });

  it("returns [] for nothing usable", async () => {
    expect(await SkillService.upsertSkills([" ", "--"])).toEqual([]);
  });
});

describe("GET /api/skills?q=", () => {
  beforeEach(resetDb);

  it("matches by prefix, exact match first, at most 10", async () => {
    await SkillService.upsertSkills([
      "JavaScript",
      "Java",
      ...Array.from({ length: 12 }, (_, i) => `Java Lib ${i}`),
      "Python",
    ]);
    const agent = await signedInAs(SystemRoleName.RECRUITER);
    const res = await agent.get("/api/skills").query({ q: "Java" }).expect(200);

    const slugs = slugsOf(res);
    expect(slugs).toHaveLength(10);
    expect(slugs[0]).toBe("java");
    expect(slugs.every((s) => s.startsWith("java"))).toBe(true);
  });

  it("finds a skill by its alias", async () => {
    await SkillService.upsertSkills(["Kubernetes", "JavaScript"]);
    const agent = await signedInAs(SystemRoleName.JOB_SEEKER);

    expect(slugsOf(await agent.get("/api/skills").query({ q: "k8s" }).expect(200))).toEqual([
      "kubernetes",
    ]);
    expect(slugsOf(await agent.get("/api/skills").query({ q: "js" }).expect(200))).toEqual([
      "javascript",
    ]);
  });

  it("requires sign-in and a query", async () => {
    await request(app).get("/api/skills").query({ q: "java" }).expect(401);
    const agent = await signedInAs(SystemRoleName.RECRUITER);
    await agent.get("/api/skills").expect(422);
    await agent.get("/api/skills").query({ q: "  " }).expect(422);
  });
});
