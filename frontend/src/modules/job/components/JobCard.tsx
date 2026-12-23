"use client";

import { useState } from "react";
import Link from "next/link";
import { WORK_MODE_LABELS } from "@/constant/enums";
import { ApiError } from "@/lib/api-client";
import { paths } from "@/utils/path";
import { useJobAction } from "../api/job.api";
import { EMPLOYMENT_TYPE_LABELS, JOB_ACTIONS, actionsFor } from "../constant/jobOptions";
import type { Job, JobAction } from "../types";

const buttonClass =
  "h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60";

// One job in the recruiter's list: summary + edit and status buttons.
// Closing can't be undone, so it asks once more inline (no browser dialog).
export function JobCard({ job }: { job: Job }) {
  const act = useJobAction();
  const [confirmClose, setConfirmClose] = useState(false);
  const required = job.skills.filter((s) => s.isRequired);
  const meta = [EMPLOYMENT_TYPE_LABELS[job.employmentType], WORK_MODE_LABELS[job.workMode], job.location].filter(Boolean);

  function run(action: JobAction) {
    if (action === "close" && !confirmClose) return setConfirmClose(true);
    setConfirmClose(false);
    act.mutate({ id: job.id, action });
  }

  return (
    <li className="flex flex-col gap-3 rounded-2xl bg-white p-4 shadow-sm">
      <div>
        <h2 className="font-semibold text-slate-900">{job.title}</h2>
        <p className="text-sm text-slate-500">{meta.join(" · ")}</p>
      </div>
      {required.length > 0 && (
        <ul className="flex flex-wrap gap-1.5" aria-label="Required skills">
          {required.map((s) => (
            <li key={s.id} className="rounded-full bg-violet-50 px-2.5 py-0.5 text-xs text-violet-800">
              {s.name}
            </li>
          ))}
        </ul>
      )}
      <div className="flex flex-wrap gap-2">
        {job.status === "OPEN" && (
          <Link
            href={paths.recruiter.discover.getHref(job.id)}
            className="flex h-10 items-center rounded-lg bg-violet-600 px-3 text-sm font-semibold text-white hover:bg-violet-700"
          >
            Find candidates
          </Link>
        )}
        {job.status !== "CLOSED" && (
          <Link href={paths.recruiter.editJob.getHref(job.id)} className={`${buttonClass} flex items-center`}>
            Edit
          </Link>
        )}
        {actionsFor(job.status).map((action) => (
          <button
            key={action}
            type="button"
            disabled={act.isPending}
            onClick={() => run(action)}
            className={action === "close" && confirmClose ? `${buttonClass} !border-rose-300 !text-rose-700` : buttonClass}
          >
            {act.isPending && act.variables.action === action
              ? JOB_ACTIONS[action].pending
              : action === "close" && confirmClose
                ? "Close for good?"
                : action === "publish" && job.status === "PAUSED"
                  ? "Re-open"
                  : JOB_ACTIONS[action].label}
          </button>
        ))}
      </div>
      {act.error && (
        <p role="alert" className="text-sm text-rose-600">
          {act.error instanceof ApiError ? act.error.message : "That didn't work. Please try again."}
        </p>
      )}
    </li>
  );
}
