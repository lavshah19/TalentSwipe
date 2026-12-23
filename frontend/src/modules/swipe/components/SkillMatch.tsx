// The card's skill row: what you have that they want (green), what's missing (grey).
export function SkillMatch({ matched, missing }: { matched: string[]; missing: string[] }) {
  if (matched.length + missing.length === 0) return null;
  return (
    <ul className="flex flex-wrap gap-1.5" aria-label="Skills">
      {matched.map((s) => (
        <li key={`m-${s}`} className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-800">
          ✓ {s}
        </li>
      ))}
      {missing.map((s) => (
        <li key={`x-${s}`} className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs text-slate-500">
          <span className="sr-only">Missing: </span>
          {s}
        </li>
      ))}
    </ul>
  );
}

// "87% match"
export function ScoreBadge({ score }: { score: number }) {
  return (
    <span className="shrink-0 rounded-full bg-violet-600 px-2.5 py-1 text-sm font-bold text-white">
      {Math.round(score)}% match
    </span>
  );
}
