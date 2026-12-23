"use client";

import { useParams } from "next/navigation";
import { EmptyState } from "@/components/ui/EmptyState";
import { FullPageSpinner } from "@/components/ui/FullPageSpinner";
import { ApiError } from "@/lib/api-client";
import { useJob } from "../api/job.api";
import { JobForm } from "./JobForm";

export function EditJob() {
  const { id } = useParams<{ id: string }>();
  const { data: job, error } = useJob(id);

  if (error) {
    const notFound = error instanceof ApiError && (error.status === 404 || error.status === 422);
    return <EmptyState title={notFound ? "Job not found" : "Couldn't load this job"} />;
  }
  if (!job) return <FullPageSpinner />;
  if (job.status === "CLOSED") return <EmptyState title="This job is closed">Closed jobs can&apos;t be edited.</EmptyState>;
  // key: a different job (or a fresh copy after saving) starts the form from its values
  return <JobForm key={`${job.id}:${job.updatedAt}`} job={job} />;
}
