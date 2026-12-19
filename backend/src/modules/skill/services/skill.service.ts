import { SKILL_ALIASES } from "../constant/skillAliases.js";
import { SkillRepository } from "../repository/skill.repository.js";
import { normalizeSkill, toSkillSlug, type NormalizedSkill } from "../utils/normalizeSkill.js";

const AUTOCOMPLETE_LIMIT = 10;

export class SkillService {
  // Used by jobs (T08), resume extraction (T12) and profile edits: turns free text into Skill rows.
  // Duplicates and blank names are dropped; the result keeps the input order.
  static async upsertSkills(names: string[]) {
    const bySlug = new Map<string, NormalizedSkill>();
    for (const name of names) {
      const skill = normalizeSkill(name);
      if (skill && !bySlug.has(skill.slug)) bySlug.set(skill.slug, skill);
    }
    if (bySlug.size === 0) return [];

    const rows = await SkillRepository.upsertMany([...bySlug.values()]);
    const rowBySlug = new Map(rows.map((row) => [row.slug, row]));
    return [...bySlug.keys()].map((slug) => rowBySlug.get(slug)!);
  }

  // The slug a name will be stored under (null if unusable), so callers can map their input
  // to the rows upsertSkills returns.
  static slugOf(name: string): string | null {
    return normalizeSkill(name)?.slug ?? null;
  }

  // Prefix search on the slug. An alias is searched too, so "js" also finds JavaScript and "k8s"
  // finds Kubernetes. Exact matches come first ("java" before "javascript").
  static async search(query: string) {
    const prefix = toSkillSlug(query);
    if (!prefix) return [];
    const prefixes = [...new Set([prefix, SKILL_ALIASES[prefix] ?? prefix])];

    const skills = await SkillRepository.searchBySlugPrefix(prefixes, AUTOCOMPLETE_LIMIT);
    return skills.sort(
      (a, b) => Number(prefixes.includes(b.slug)) - Number(prefixes.includes(a.slug)),
    );
  }
}
