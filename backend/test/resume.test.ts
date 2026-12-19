import { GetObjectCommand } from "@aws-sdk/client-s3";
import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import app from "../src/app";
import { prisma } from "../src/lib/prisma";
import { s3 } from "../src/lib/s3";
import { SystemRoleName } from "../src/constant/role";
import { resetDb, signedInAs } from "./helpers";

type Resume = { id: string; fileName: string; sizeBytes: number; status: string };
const resumeOf = (res: request.Response) => (res.body as { data: { resume: Resume } }).data.resume;

// Smallest thing that passes the magic-byte check; the content doesn't matter until T12.
const pdf = (text = "hello") => Buffer.from(`%PDF-1.7\n${text}\n%%EOF`);

const upload = (agent: ReturnType<typeof request.agent>, file: Buffer, name = "cv.pdf") =>
  agent.post("/api/candidates/me/resumes").attach("file", file, name);

beforeEach(resetDb);

describe("POST /api/candidates/me/resumes", () => {
  it("stores the PDF in S3 and creates an UPLOADED resume", async () => {
    const agent = await signedInAs(SystemRoleName.JOB_SEEKER);
    const file = pdf();
    const resume = resumeOf(await upload(agent, file, "Jane Doe CV.pdf").expect(201));

    expect(resume).toMatchObject({
      fileName: "Jane Doe CV.pdf",
      sizeBytes: file.length,
      status: "UPLOADED",
    });

    const row = await prisma.resume.findUniqueOrThrow({ where: { id: resume.id } });
    expect(row.s3Key).toMatch(new RegExp(`^resumes/${row.candidateId}/[0-9a-f-]{36}\\.pdf$`));
    expect(row.checksum).toMatch(/^[0-9a-f]{64}$/);
    expect(row.mimeType).toBe("application/pdf");

    const object = await s3.send(
      new GetObjectCommand({ Bucket: process.env.S3_BUCKET, Key: row.s3Key }),
    );
    expect(Buffer.from(await object.Body!.transformToByteArray())).toEqual(file);
  });

  it("rejects a non-PDF even when it's named .pdf (400)", async () => {
    const agent = await signedInAs(SystemRoleName.JOB_SEEKER);
    const res = await upload(agent, Buffer.from("<html>not a pdf</html>"), "fake.pdf").expect(400);
    expect(res.body).toEqual({ error: "Only PDF files are accepted" });
    expect(await prisma.resume.count()).toBe(0);
  });

  it("rejects a file over 5 MB (413)", async () => {
    const agent = await signedInAs(SystemRoleName.JOB_SEEKER);
    const big = Buffer.concat([pdf(), Buffer.alloc(5 * 1024 * 1024)]);
    await upload(agent, big).expect(413);
  });

  it("requires a file in the 'file' field (400)", async () => {
    const agent = await signedInAs(SystemRoleName.JOB_SEEKER);
    await agent.post("/api/candidates/me/resumes").field("note", "no file").expect(400);
  });

  it("strips paths from the file name", async () => {
    const agent = await signedInAs(SystemRoleName.JOB_SEEKER);
    const resume = resumeOf(await upload(agent, pdf(), "../../etc/passwd.pdf").expect(201));
    expect(resume.fileName).toBe("passwd.pdf");
  });

  it("is for job seekers only", async () => {
    const recruiter = await signedInAs(SystemRoleName.RECRUITER);
    await upload(recruiter, pdf()).expect(403);
    await request(app)
      .post("/api/candidates/me/resumes")
      .attach("file", pdf(), "cv.pdf")
      .expect(401);
  });
});

describe("reading resumes", () => {
  it("lists the candidate's uploads newest first and returns one by id", async () => {
    const agent = await signedInAs(SystemRoleName.JOB_SEEKER);
    const first = resumeOf(await upload(agent, pdf("one"), "one.pdf").expect(201));
    const second = resumeOf(await upload(agent, pdf("two"), "two.pdf").expect(201));

    const list = await agent.get("/api/candidates/me/resumes").expect(200);
    const ids = (list.body as { data: { resumes: Resume[] } }).data.resumes.map((r) => r.id);
    expect(ids).toEqual([second.id, first.id]);

    const one = resumeOf(await agent.get(`/api/candidates/me/resumes/${first.id}`).expect(200));
    expect(one).toMatchObject({ fileName: "one.pdf", status: "UPLOADED" });
    expect(one).not.toHaveProperty("s3Key");
  });

  it("gives a working 5-minute download link", async () => {
    const agent = await signedInAs(SystemRoleName.JOB_SEEKER);
    const file = pdf("download me");
    const resume = resumeOf(await upload(agent, file, "my cv.pdf").expect(201));

    const res = await agent.get(`/api/candidates/me/resumes/${resume.id}/download`).expect(200);
    const { url } = (res.body as { data: { url: string; expiresAt: string } }).data;
    expect(url).toContain("X-Amz-Expires=300");

    const download = await fetch(url);
    expect(download.status).toBe(200);
    expect(Buffer.from(await download.arrayBuffer())).toEqual(file);
  });

  it("never shows another candidate's resume (404)", async () => {
    const owner = await signedInAs(SystemRoleName.JOB_SEEKER, "owner@test.dev");
    const other = await signedInAs(SystemRoleName.JOB_SEEKER, "other@test.dev");
    const resume = resumeOf(await upload(owner, pdf()).expect(201));

    await other.get(`/api/candidates/me/resumes/${resume.id}`).expect(404);
    await other.get(`/api/candidates/me/resumes/${resume.id}/download`).expect(404);
    const list = await other.get("/api/candidates/me/resumes").expect(200);
    expect((list.body as { data: { resumes: Resume[] } }).data.resumes).toEqual([]);
  });

  it("shows up as latestResume on the profile", async () => {
    const agent = await signedInAs(SystemRoleName.JOB_SEEKER);
    await upload(agent, pdf(), "cv.pdf").expect(201);
    const profile = await agent.get("/api/candidates/me").expect(200);
    expect(
      (profile.body as { data: { profile: { latestResume: Resume } } }).data.profile.latestResume,
    ).toMatchObject({
      fileName: "cv.pdf",
      status: "UPLOADED",
    });
  });
});
