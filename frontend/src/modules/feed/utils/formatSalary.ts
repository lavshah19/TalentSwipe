// 60000–90000 USD → "$60K – $90K / year"; one bound → "From $60K" / "Up to $90K"; none → null.
export function formatSalary(min: number | null, max: number | null, currency: string | null) {
  if (min === null && max === null) return null;
  const fmt = (n: number) =>
    new Intl.NumberFormat("en", {
      ...(currency ? { style: "currency", currency } : {}),
      notation: "compact",
      maximumFractionDigits: 1,
    }).format(n);
  const range = min !== null && max !== null ? `${fmt(min)} – ${fmt(max)}` : min !== null ? `From ${fmt(min)}` : `Up to ${fmt(max!)}`;
  return `${range} / year`;
}
