import { randomBytes } from "node:crypto";

// "Acme Café & Co." → "acme-cafe-co". URL-safe, lowercase, at most 60 chars.
export function slugify(text: string): string {
  const slug = text
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "") // strip accents
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60)
    .replace(/-+$/, "");
  return slug || "item";
}

// "acme" → "acme-k3f9": for when the plain slug is already taken.
export const withRandomSuffix = (slug: string) => `${slug}-${randomBytes(3).toString("hex")}`;
