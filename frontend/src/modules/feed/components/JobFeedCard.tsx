import { EXPERIENCE_LEVEL_LABELS, WORK_MODE_LABELS } from "@/constant/enums";
import { EMPLOYMENT_TYPE_LABELS } from "@/modules/job/constant/jobOptions";
import { ScoreBadge, SkillMatch } from "@/modules/swipe/components/SkillMatch";
import type { JobFeedItem } from "../types";
import { formatSalary } from "../utils/formatSalary";
import { FeedCardShell } from "./FeedCardShell";

export function JobFeedCard({ item }: { item: JobFeedItem }) {
  const { job } = item;
  const facts = [
    EMPLOYMENT_TYPE_LABELS[job.employmentType],
    WORK_MODE_LABELS[job.workMode],
    EXPERIENCE_LEVEL_LABELS[job.experienceLevel],
    job.location,
  ].filter(Boolean);
  const salary = formatSalary(job.salaryMin, job.salaryMax, job.currency);

  return (
    <FeedCardShell
      header={
        <>
          <div className="min-w-0">
            <p className="truncate text-sm font-medium text-violet-700">{job.company.name}</p>
            <h2 className="text-xl font-bold text-slate-900">{job.title}</h2>
          </div>
          <ScoreBadge score={item.score} />
        </>
      }
    >
      <p className="text-sm text-slate-500">{facts.join(" · ")}</p>
      {salary && <p className="font-semibold text-slate-800">{salary}</p>}
      <SkillMatch matched={item.matchedSkills} missing={item.missingSkills} />
      <p className="text-sm whitespace-pre-line text-slate-700">{job.description}</p>
    </FeedCardShell>
  );
}
