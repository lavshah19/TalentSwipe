import type { JobWithRelations } from "../repository/job.repository.js";

// API shape of a job: Decimal → number (Prisma sends Decimals as strings), skills flattened.
export function toJobResponse(job: JobWithRelations) {
  const { skills, minYears, ...rest } = job;
  return {
    ...rest,
    minYears: minYears === null ? null : Number(minYears),
    skills: skills.map(({ skill, isRequired, minYears: skillYears }) => ({
      ...skill,
      isRequired,
      minYears: skillYears === null ? null : Number(skillYears),
    })),
  };
}

export type JobResponse = ReturnType<typeof toJobResponse>;
