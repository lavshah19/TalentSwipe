import { prisma } from "../../../lib/prisma.js";
import type { NormalizedSkill } from "../utils/normalizeSkill.js";

const skillSelect = { id: true, name: true, slug: true } as const;

export class SkillRepository {
  // Insert the new ones, ignore the ones that exist (also safe when two requests race),
  // then read all of them back.
  static async upsertMany(skills: NormalizedSkill[]) {
    await prisma.skill.createMany({ data: skills, skipDuplicates: true });
    return prisma.skill.findMany({
      where: { slug: { in: skills.map((s) => s.slug) } },
      select: skillSelect,
    });
  }

  // ponytail: LIKE 'x%' on a few thousand skills is instant. If the table grows to 100k+,
  // add a text_pattern_ops index on slug.
  static async searchBySlugPrefix(prefixes: string[], limit: number) {
    return prisma.skill.findMany({
      where: { OR: prefixes.map((p) => ({ slug: { startsWith: p } })) },
      select: skillSelect,
      orderBy: { slug: "asc" },
      take: limit,
    });
  }
}
