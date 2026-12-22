import { Prisma } from "../../../generated/prisma/client.js";
import { prisma } from "../../../lib/prisma.js";

export type EmbeddingKind = "candidate" | "job";

// The ai.* tables are outside the Prisma schema (so Prisma never touches the HNSW indexes),
// hence raw SQL. Table/column names come from this fixed map, never from input.
const TARGETS = {
  candidate: { table: "ai.candidate_embeddings", key: "candidate_id", owner: "candidate_profiles" },
  job: { table: "ai.job_embeddings", key: "job_id", owner: "jobs" },
} as const;

export class EmbeddingRepository {
  // Insert or replace the vector and stamp embeddedAt on the owner row, together.
  static async upsert(kind: EmbeddingKind, id: string, vector: number[], model: string) {
    const { table, key, owner } = TARGETS[kind];
    const literal = `[${vector.join(",")}]`; // pgvector's text format
    await prisma.$transaction([
      prisma.$executeRaw`
        INSERT INTO ${Prisma.raw(table)} (${Prisma.raw(key)}, embedding, model, updated_at)
        VALUES (${id}, ${literal}::vector, ${model}, now())
        ON CONFLICT (${Prisma.raw(key)})
        DO UPDATE SET embedding = EXCLUDED.embedding, model = EXCLUDED.model, updated_at = now()`,
      prisma.$executeRaw`UPDATE ${Prisma.raw(owner)} SET "embeddedAt" = now() WHERE id = ${id}`,
    ]);
  }
}
