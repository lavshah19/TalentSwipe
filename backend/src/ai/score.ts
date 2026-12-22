// The match score on every feed card (TECHNICAL_ARCHITECTURE §4.4): deterministic, free, instant.

// Raw cosine similarity of text-embedding-3-small rarely leaves ~0.2 (unrelated) … ~0.7 (very
// close), so 0.45 would show as a poor 45%. Stretch that band to 0…1 before weighting.
// ponytail: hand-picked calibration knobs; tune them from real Swipe.score/match data later.
const SIMILARITY_FLOOR = 0.2;
const SIMILARITY_CEILING = 0.7;
const SIMILARITY_WEIGHT = 0.7;
const COVERAGE_WEIGHT = 0.3;

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));

export interface FeedSkill {
  name: string;
  slug: string;
  isRequired: boolean;
}

// What the card explains: which of the job's skills the candidate has, which required ones are
// missing, and the share of required skills covered (1 when the job requires none).
export function compareSkills(jobSkills: FeedSkill[], candidateSlugs: Set<string>) {
  const has = (s: FeedSkill) => candidateSlugs.has(s.slug);
  const required = jobSkills.filter((s) => s.isRequired);
  return {
    matchedSkills: jobSkills.filter(has).map((s) => s.name),
    missingSkills: required.filter((s) => !has(s)).map((s) => s.name),
    coverage: required.length ? required.filter(has).length / required.length : 1,
  };
}

// 0–100. Without an embedding on either side (cold start) the skill coverage is all we have.
export function matchScore(similarity: number | null, coverage: number): number {
  if (similarity === null) return Math.round(100 * coverage);
  const stretched = clamp01(
    (similarity - SIMILARITY_FLOOR) / (SIMILARITY_CEILING - SIMILARITY_FLOOR),
  );
  return Math.round(100 * (SIMILARITY_WEIGHT * stretched + COVERAGE_WEIGHT * coverage));
}
