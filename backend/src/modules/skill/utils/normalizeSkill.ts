import { SKILL_ALIASES, SKILL_DISPLAY_NAMES } from "../constant/skillAliases.js";

export interface NormalizedSkill {
  name: string; // what we show: "Node.js"
  slug: string; // what we match on: "nodejs"
}

const MAX_LENGTH = 100; // Skill.name / Skill.slug are VarChar(100)

// "Node.js" / "node js" / "NodeJS" → "nodejs". Symbols that carry meaning are spelled out first,
// so "C++", "C#" and "C" stay three different skills.
export function toSkillSlug(text: string): string {
  return text
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\+/g, "plus")
    .replace(/#/g, "sharp")
    .replace(/[^a-z0-9]/g, "")
    .slice(0, MAX_LENGTH);
}

// Returns null for input with nothing usable in it ("  ", "---").
export function normalizeSkill(raw: string): NormalizedSkill | null {
  const cleaned = raw.trim().replace(/\s+/g, " ").slice(0, MAX_LENGTH);
  const plainSlug = toSkillSlug(cleaned);
  if (!plainSlug) return null;

  const slug = SKILL_ALIASES[plainSlug] ?? plainSlug;
  return { slug, name: SKILL_DISPLAY_NAMES[slug] ?? cleaned };
}
