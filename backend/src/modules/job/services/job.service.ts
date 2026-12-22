import createHttpError from "http-errors";
import type { JobEmbedSource } from "../../../ai/embedText.js";
import { requestEmbed } from "../../../queue/queues.js";
import { JobStatus, type Prisma } from "../../../generated/prisma/client.js";
import { CompanyService } from "../../company/services/company.service.js";
import { SkillService } from "../../skill/services/skill.service.js";
import { JOB_TRANSITIONS, type JobAction } from "../constant/jobTransitions.js";
import { JobRepository, type JobSkillRow } from "../repository/job.repository.js";
import { toJobResponse } from "../utils/toJobResponse.js";
import type { CreateJobInput, JobSkillInput, UpdateJobInput } from "../validator/job.validator.js";

// Job fields that are part of the embedding text (ai/embedText.ts).
const EMBEDDED_FIELDS = ["title", "description", "experienceLevel", "workMode", "skills"] as const;

// Recruiter endpoints are scoped by the recruiter's company: another company's job is a 404,
// never a 403, so ids of other companies' jobs don't leak.
export class JobService {
  static async create(userId: string, input: CreateJobInput) {
    const { companyId } = await CompanyService.getRecruiterContext(userId);
    const { skills, ...fields } = input;
    assertSalaryRange(fields.salaryMin, fields.salaryMax);

    const job = await JobRepository.create(
      { ...fields, companyId, postedById: userId, status: JobStatus.DRAFT },
      await resolveSkills(skills),
    );
    return toJobResponse(job);
  }

  static async update(userId: string, jobId: string, input: UpdateJobInput) {
    const job = await JobService.findOwnedOrThrow(userId, jobId);
    if (job.status === JobStatus.CLOSED) throw createHttpError(409, "A closed job can't be edited");

    const { skills, ...fields } = input;
    const skillRows = skills && (await resolveSkills(skills));
    assertSalaryRange(pick(fields.salaryMin, job.salaryMin), pick(fields.salaryMax, job.salaryMax));
    // A live job must stay publishable.
    if (job.status === JobStatus.OPEN && skillRows) assertHasRequiredSkill(skillRows);

    const updated = await JobRepository.update(job.id, fields, skillRows);
    // Only live jobs are matched; a draft is embedded when it's published.
    if (job.status === JobStatus.OPEN && EMBEDDED_FIELDS.some((field) => field in input)) {
      await requestEmbed("job", job.id);
    }
    return toJobResponse(updated);
  }

  static async changeStatus(userId: string, jobId: string, action: JobAction) {
    const job = await JobService.findOwnedOrThrow(userId, jobId);
    const rule = JOB_TRANSITIONS[action];
    if (!rule.from.includes(job.status)) {
      throw createHttpError(409, `Can't ${action} a job that is ${job.status.toLowerCase()}`);
    }

    const now = new Date();
    const data: Prisma.JobUpdateManyMutationInput = { status: rule.to };
    if (action === "publish") {
      assertSalaryRange(job.salaryMin, job.salaryMax);
      assertHasRequiredSkill(job.skills);
      data.publishedAt = job.publishedAt ?? now; // re-opening a paused job keeps the first date
    }
    if (action === "close") data.closedAt = now;

    // Two recruiters clicking at once: only one transition wins, the other gets 409.
    if (!(await JobRepository.transition(job.id, job.companyId, rule.from, data))) {
      throw createHttpError(409, "The job was changed by someone else, please reload");
    }
    if (action === "publish") await requestEmbed("job", job.id); // after the commit
    return JobService.getOwned(userId, job.id);
  }

  static async listMine(userId: string, status?: JobStatus) {
    const { companyId } = await CompanyService.getRecruiterContext(userId);
    // ponytail: no pagination; add a cursor once a company has hundreds of jobs.
    const jobs = await JobRepository.listByCompany(companyId, status);
    return jobs.map(toJobResponse);
  }

  static async getOwned(userId: string, jobId: string) {
    return toJobResponse(await JobService.findOwnedOrThrow(userId, jobId));
  }

  // Anyone signed in can read a job, except drafts, which only its own company sees.
  static async getVisible(userId: string, jobId: string) {
    const job = await JobRepository.findById(jobId);
    if (!job) throw createHttpError(404, "Job not found");
    if (job.status === JobStatus.DRAFT) {
      const ctx = await CompanyService.findRecruiterContext(userId);
      if (ctx?.companyId !== job.companyId) throw createHttpError(404, "Job not found");
    }
    return toJobResponse(job);
  }

  // A job someone can swipe on: it must exist and be OPEN. Drafts are 404 to everyone but the
  // owning company; the recruiter side checks ownership first with getOwned().
  static async getOpenJob(jobId: string) {
    const job = await JobRepository.findById(jobId);
    if (!job || job.status === JobStatus.DRAFT) throw createHttpError(404, "Job not found");
    assertOpen(job.status);
    return job;
  }

  static async getOwnedOpenJob(userId: string, jobId: string) {
    const job = await JobService.findOwnedOrThrow(userId, jobId);
    assertOpen(job.status);
    return job;
  }

  // For the embed worker. null = deleted, or a draft (drafts are never matched).
  static async findForEmbedding(jobId: string): Promise<JobEmbedSource | null> {
    const job = await JobRepository.findById(jobId);
    if (!job || job.status === JobStatus.DRAFT) return null;
    return {
      ...job,
      skills: job.skills.map((s) => ({ name: s.skill.name, isRequired: s.isRequired })),
    };
  }

  private static async findOwnedOrThrow(userId: string, jobId: string) {
    const { companyId } = await CompanyService.getRecruiterContext(userId);
    const job = await JobRepository.findOwned(jobId, companyId);
    if (!job) throw createHttpError(404, "Job not found");
    return job;
  }
}

// Turns { name, isRequired, minYears } from the form into JobSkill rows, creating unknown skills.
// "React" and "reactjs" are the same skill: kept once, required if either says so.
async function resolveSkills(inputs: JobSkillInput[]): Promise<JobSkillRow[]> {
  const skills = await SkillService.upsertSkills(inputs.map((i) => i.name));
  const idBySlug = new Map(skills.map((s) => [s.slug, s.id]));

  const rows = new Map<string, JobSkillRow>();
  for (const input of inputs) {
    const slug = SkillService.slugOf(input.name);
    const skillId = slug && idBySlug.get(slug);
    if (!skillId) continue;

    const existing = rows.get(skillId);
    rows.set(skillId, {
      skillId,
      isRequired: input.isRequired || (existing?.isRequired ?? false),
      minYears: existing?.minYears ?? input.minYears ?? null,
    });
  }
  return [...rows.values()];
}

function assertOpen(status: JobStatus) {
  if (status !== JobStatus.OPEN) {
    throw createHttpError(409, `This job is ${status.toLowerCase()}, not open`);
  }
}

function assertSalaryRange(min?: number | null, max?: number | null) {
  if (min != null && max != null && min > max) {
    throw createHttpError(422, "Minimum salary can't be higher than maximum salary");
  }
}

function assertHasRequiredSkill(skills: { isRequired: boolean }[]) {
  if (!skills.some((s) => s.isRequired)) {
    throw createHttpError(422, "A job needs at least one required skill to be published");
  }
}

// PATCH semantics: undefined = keep the current value, null = clear it.
const pick = <T>(next: T | undefined, current: T) => (next === undefined ? current : next);
