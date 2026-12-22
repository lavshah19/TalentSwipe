import { candidateEmbedText, jobEmbedText } from "../../../ai/embedText.js";
import { EMBEDDING_DIMENSIONS, getEmbeddings } from "../../../ai/models.js";
import { env } from "../../../config/env.js";
import { CandidateService } from "../../candidate/services/candidate.service.js";
import { JobService } from "../../job/services/job.service.js";
import { EmbeddingRepository, type EmbeddingKind } from "../repository/embedding.repository.js";

export type EmbedResult = "embedded" | "skipped";

export class EmbeddingService {
  // Run by the embed worker. Reads the current data (the job only carries an id), so running it
  // twice just writes the same vector again.
  static async embed(kind: EmbeddingKind, id: string): Promise<EmbedResult> {
    const text = await EmbeddingService.textFor(kind, id);
    if (!text) return "skipped"; // deleted, or nothing to embed yet (empty profile)

    const vector = await getEmbeddings().embedQuery(text);
    if (vector.length !== EMBEDDING_DIMENSIONS) {
      throw new Error(`Expected ${EMBEDDING_DIMENSIONS} dimensions, got ${vector.length}`);
    }
    await EmbeddingRepository.upsert(kind, id, vector, env.EMBEDDING_MODEL);
    return "embedded";
  }

  private static async textFor(kind: EmbeddingKind, id: string): Promise<string | null> {
    if (kind === "job") {
      const job = await JobService.findForEmbedding(id);
      return job && jobEmbedText(job);
    }
    const candidate = await CandidateService.findForEmbedding(id);
    if (!candidate || (!candidate.headline && candidate.skills.length === 0)) return null;
    return candidateEmbedText(candidate);
  }
}
