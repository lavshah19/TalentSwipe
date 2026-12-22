import { Prisma } from "../../../generated/prisma/client.js";
import { prisma } from "../../../lib/prisma.js";
import type { JobFeedQuery } from "../validator/feed.validator.js";

// Read model for the two feeds. Ranking needs jobs, candidates, skills, swipes and the ai.*
// vectors in one SQL query, so this repository reads across those tables (read-only).

// Candidates for re-scoring in TypeScript; the top FEED_SIZE of them are returned.
const CANDIDATE_POOL = 50;

export interface RankedRow {
  id: string;
  similarity: number | null; // null = an embedding is missing on either side (cold start)
  interested: boolean;
}

// LIKE treats % and _ as wildcards; a location typed by a user is plain text.
const escapeLike = (text: string) => text.replace(/[\\%_]/g, (c) => `\\${c}`);

// Exact cosine over every OPEN job. Each row is also ranked by skill overlap and recency, so a
// missing embedding (not embedded yet, or embedding failed) still gives a sensible order.
// ponytail: exact scan instead of the HNSW index: a few ms at thousands of jobs and exact with
// filters. Past ~50k open jobs, order by `je.embedding <=> ce.embedding` alone to use the index.
export class FeedRepository {
  static async rankJobsForCandidate(candidateId: string, filters: JobFeedQuery) {
    const where = [
      filters.workMode && Prisma.sql`AND j."workMode" = ${filters.workMode}::"WorkMode"`,
      filters.experienceLevel &&
        Prisma.sql`AND j."experienceLevel" = ${filters.experienceLevel}::"ExperienceLevel"`,
      filters.location && Prisma.sql`AND j.location ILIKE ${`%${escapeLike(filters.location)}%`}`,
    ].filter((part): part is Prisma.Sql => Boolean(part));

    return prisma.$queryRaw<RankedRow[]>`
      SELECT j.id,
             1 - (je.embedding <=> ce.embedding) AS similarity,
             false AS interested
      FROM jobs j
      LEFT JOIN ai.job_embeddings je ON je.job_id = j.id
      LEFT JOIN ai.candidate_embeddings ce ON ce.candidate_id = ${candidateId}
      WHERE j.status = 'OPEN' AND j."deletedAt" IS NULL
        -- already swiped by this candidate, or the recruiter already passed on them
        AND NOT EXISTS (
          SELECT 1 FROM swipes s
          WHERE s."candidateId" = ${candidateId} AND s."jobId" = j.id
            AND (s.side = 'CANDIDATE' OR s.direction = 'LEFT'))
        ${where.length ? Prisma.join(where, " ") : Prisma.empty}
      ORDER BY similarity DESC NULLS LAST,
               (SELECT count(*) FROM job_skills js
                JOIN candidate_skills cs ON cs."skillId" = js."skillId" AND cs."candidateId" = ${candidateId}
                WHERE js."jobId" = j.id) DESC,
               j."publishedAt" DESC
      LIMIT ${CANDIDATE_POOL}`;
  }

  // Candidates who already liked the job come first: that's where early matches come from.
  static async rankCandidatesForJob(jobId: string) {
    return prisma.$queryRaw<RankedRow[]>`
      SELECT c.id,
             1 - (ce.embedding <=> je.embedding) AS similarity,
             EXISTS (
               SELECT 1 FROM swipes s
               WHERE s."candidateId" = c.id AND s."jobId" = ${jobId}
                 AND s.side = 'CANDIDATE' AND s.direction = 'RIGHT') AS interested
      FROM candidate_profiles c
      LEFT JOIN ai.candidate_embeddings ce ON ce.candidate_id = c.id
      LEFT JOIN ai.job_embeddings je ON je.job_id = ${jobId}
      -- ponytail: "has a confirmed resume" = has a profile worth showing. Revisit if profiles
      -- can ever be built without a resume.
      WHERE c."openToWork" AND c."activeResumeId" IS NOT NULL
        -- already swiped by the recruiter side, or the candidate passed on this job
        AND NOT EXISTS (
          SELECT 1 FROM swipes s
          WHERE s."candidateId" = c.id AND s."jobId" = ${jobId}
            AND (s.side = 'RECRUITER' OR s.direction = 'LEFT'))
      ORDER BY interested DESC,
               similarity DESC NULLS LAST,
               (SELECT count(*) FROM candidate_skills cs
                JOIN job_skills js ON js."skillId" = cs."skillId" AND js."jobId" = ${jobId}
                WHERE cs."candidateId" = c.id) DESC,
               c."updatedAt" DESC
      LIMIT ${CANDIDATE_POOL}`;
  }

  // ---- card data for the ranked ids ----

  static async findJobCards(ids: string[]) {
    return prisma.job.findMany({
      where: { id: { in: ids } },
      select: {
        id: true,
        title: true,
        description: true,
        employmentType: true,
        workMode: true,
        experienceLevel: true,
        location: true,
        salaryMin: true,
        salaryMax: true,
        currency: true,
        publishedAt: true,
        company: { select: { name: true, slug: true, logoKey: true } },
        skills: { select: { isRequired: true, skill: { select: { name: true, slug: true } } } },
      },
    });
  }

  static async findCandidateCards(ids: string[]) {
    return prisma.candidateProfile.findMany({
      where: { id: { in: ids } },
      select: {
        id: true,
        headline: true,
        summary: true,
        location: true,
        experienceLevel: true,
        yearsOfExperience: true,
        preferredWorkMode: true,
        skills: { select: { skill: { select: { name: true, slug: true } } } },
        experiences: {
          select: { title: true, company: true, startDate: true, endDate: true },
          orderBy: [{ endDate: { sort: "desc", nulls: "first" } }, { startDate: "desc" }],
          take: 3,
        },
      },
    });
  }

  // Similarity of one candidate/job pair; null if either has no embedding yet.
  static async pairSimilarity(candidateId: string, jobId: string) {
    const rows = await prisma.$queryRaw<{ similarity: number }[]>`
      SELECT 1 - (je.embedding <=> ce.embedding) AS similarity
      FROM ai.job_embeddings je, ai.candidate_embeddings ce
      WHERE je.job_id = ${jobId} AND ce.candidate_id = ${candidateId}`;
    return rows[0]?.similarity ?? null;
  }

  static async findJobSkills(jobId: string) {
    const rows = await prisma.jobSkill.findMany({
      where: { jobId },
      select: { isRequired: true, skill: { select: { name: true, slug: true } } },
    });
    return rows.map(({ isRequired, skill }) => ({ ...skill, isRequired }));
  }

  static async findCandidateSkillSlugs(candidateId: string) {
    const rows = await prisma.candidateSkill.findMany({
      where: { candidateId },
      select: { skill: { select: { slug: true } } },
    });
    return new Set(rows.map((row) => row.skill.slug));
  }
}
