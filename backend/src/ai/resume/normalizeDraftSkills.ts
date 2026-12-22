import { SkillService } from "../../modules/skill/services/skill.service";
import type { ResumeDraft, ResumeExtraction } from "./schema";

// LLM skill names → our Skill rows (T07): "ReactJS" and "React" become one `react`, shown with
// the canonical name. Creating the rows here also grows the autocomplete list.
export async function normalizeDraftSkills(
  skills: ResumeExtraction["skills"],
): Promise<ResumeDraft["skills"]> {
  const rows = await SkillService.upsertSkills(skills.map((s) => s.name));
  const bySlug = new Map(
    rows.map((row) => [row.slug, { name: row.name, slug: row.slug, years: null as number | null }]),
  );

  for (const skill of skills) {
    const entry = bySlug.get(SkillService.slugOf(skill.name) ?? "");
    if (entry && skill.years !== null) entry.years = Math.max(entry.years ?? 0, skill.years);
  }
  return [...bySlug.values()];
}
