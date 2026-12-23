// "2024-03-01T00:00:00.000Z" → "Mar 2024"; null → fallback (an empty end date means "Present").
export function formatMonth(iso: string | null, fallback = "") {
  if (!iso) return fallback;
  return new Date(iso).toLocaleDateString("en", { month: "short", year: "numeric", timeZone: "UTC" });
}
