"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { EmptyState } from "@/components/ui/EmptyState";
import { FullPageSpinner } from "@/components/ui/FullPageSpinner";
import { ServerUnreachable } from "@/components/ui/ServerUnreachable";
import { optionsOf } from "@/constant/enums";
import { paths } from "@/utils/path";
import { useMyJobs } from "../api/job.api";
import { EMPTY_TAB_MESSAGES, JOB_STATUS_LABELS } from "../constant/jobOptions";
import type { JobStatus } from "../types";
import { JobCard } from "./JobCard";

const isStatus = (s: string | null): s is JobStatus => !!s && s in JOB_STATUS_LABELS;

// The company's jobs, one status per tab (?status=, so links and reloads keep the tab).
export function JobList() {
  const param = useSearchParams().get("status");
  const status: JobStatus = isStatus(param) ? param : "OPEN";
  const { data: jobs, error, refetch } = useMyJobs(status);

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-4 px-4 py-6 md:py-10">
      <header className="flex items-center justify-between gap-4">
        <h1 className="text-2xl font-bold text-slate-900">Jobs</h1>
        <Link
          href={paths.recruiter.newJob.getHref()}
          className="flex h-11 items-center rounded-lg bg-violet-600 px-4 font-semibold text-white hover:bg-violet-700"
        >
          + New job
        </Link>
      </header>

      <nav aria-label="Job status" className="flex gap-1 overflow-x-auto rounded-xl bg-slate-100 p-1">
        {optionsOf(JOB_STATUS_LABELS).map(([value, label]) => (
          <Link
            key={value}
            href={paths.recruiter.jobs.getHref(value)}
            aria-current={value === status ? "page" : undefined}
            className="flex h-10 flex-1 items-center justify-center rounded-lg px-3 text-sm font-medium whitespace-nowrap text-slate-600 aria-[current=page]:bg-white aria-[current=page]:text-violet-700 aria-[current=page]:shadow-sm"
          >
            {label}
          </Link>
        ))}
      </nav>

      {error ? (
        <ServerUnreachable onRetry={() => void refetch()} />
      ) : !jobs ? (
        <FullPageSpinner />
      ) : jobs.length === 0 ? (
        <EmptyState title={EMPTY_TAB_MESSAGES[status]} />
      ) : (
        <ul className="flex flex-col gap-3">
          {jobs.map((job) => (
            <JobCard key={job.id} job={job} />
          ))}
        </ul>
      )}
    </div>
  );
}
