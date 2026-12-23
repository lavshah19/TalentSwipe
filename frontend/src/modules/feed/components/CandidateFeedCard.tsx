import { EXPERIENCE_LEVEL_LABELS, WORK_MODE_LABELS } from "@/constant/enums";
import { ScoreBadge, SkillMatch } from "@/modules/swipe/components/SkillMatch";
import type { CandidateFeedItem } from "../types";
import { FeedCardShell } from "./FeedCardShell";

// No name or photo: recruiters see those after a match.
export function CandidateFeedCard({ item }: { item: CandidateFeedItem }) {
  const { candidate: c } = item;
  const facts = [
    c.experienceLevel && EXPERIENCE_LEVEL_LABELS[c.experienceLevel],
    c.yearsOfExperience !== null && `${c.yearsOfExperience} yrs`,
    c.preferredWorkMode && WORK_MODE_LABELS[c.preferredWorkMode],
    c.location,
  ].filter(Boolean);
  const extra = c.skills.filter((s) => !item.matchedSkills.includes(s) && !item.missingSkills.includes(s));

  return (
    <FeedCardShell
      header={
        <>
          <div className="min-w-0">
            {item.interestedInYou && (
              <p className="mb-1 inline-block rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-800">
                ★ Interested in you
              </p>
            )}
            <h2 className="text-xl font-bold text-slate-900">{c.headline ?? "Candidate"}</h2>
          </div>
          <ScoreBadge score={item.score} />
        </>
      }
    >
      <p className="text-sm text-slate-500">{facts.join(" · ")}</p>
      <SkillMatch matched={item.matchedSkills} missing={item.missingSkills} />
      {extra.length > 0 && <p className="text-xs text-slate-500">Also: {extra.join(", ")}</p>}
      {c.experiences.length > 0 && (
        <ul className="flex flex-col gap-1 text-sm">
          {c.experiences.map((e, i) => (
            <li key={i} className="text-slate-700">
              <span className="font-medium">{e.title}</span> · {e.company}
              {!e.endDate && <span className="text-slate-500"> (current)</span>}
            </li>
          ))}
        </ul>
      )}
      {c.summary && <p className="text-sm whitespace-pre-line text-slate-700">{c.summary}</p>}
    </FeedCardShell>
  );
}
