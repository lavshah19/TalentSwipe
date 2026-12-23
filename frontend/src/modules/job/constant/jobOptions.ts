import type { EmploymentType, JobAction, JobStatus } from "../types";

export const EMPLOYMENT_TYPE_LABELS: Record<EmploymentType, string> = {
  FULL_TIME: "Full-time",
  PART_TIME: "Part-time",
  CONTRACT: "Contract",
  INTERNSHIP: "Internship",
  FREELANCE: "Freelance",
};

// Tab order on the jobs page.
export const JOB_STATUS_LABELS: Record<JobStatus, string> = {
  OPEN: "Open",
  DRAFT: "Drafts",
  PAUSED: "Paused",
  CLOSED: "Closed",
};

export const EMPTY_TAB_MESSAGES: Record<JobStatus, string> = {
  OPEN: "No open jobs. Publish one and it shows up here, ready for candidates.",
  DRAFT: "No drafts.",
  PAUSED: "No paused jobs.",
  CLOSED: "No closed jobs.",
};

// Same rules as the API (backend job/constant/jobTransitions.ts): which buttons a job gets.
export const JOB_ACTIONS: Record<JobAction, { from: JobStatus[]; label: string; pending: string }> = {
  publish: { from: ["DRAFT", "PAUSED"], label: "Publish", pending: "Publishing…" },
  pause: { from: ["OPEN"], label: "Pause", pending: "Pausing…" },
  close: { from: ["OPEN", "PAUSED"], label: "Close", pending: "Closing…" },
};

export const actionsFor = (status: JobStatus) =>
  (Object.keys(JOB_ACTIONS) as JobAction[]).filter((a) => JOB_ACTIONS[a].from.includes(status));
