"use client";

import { ApiError } from "@/lib/api-client";
import { useRetryResume } from "../api/resume.api";
import type { ResumeSummary } from "../types";

// While the AI reads the resume, or when it couldn't: the server's reason + retry / re-upload.
export function ResumeStatusCard({ resume, onUploadAnother }: { resume: ResumeSummary; onUploadAnother: () => void }) {
  const retry = useRetryResume();

  if (resume.status !== "FAILED") {
    return (
      <div role="status" className="flex flex-col items-center gap-3 rounded-2xl bg-white p-8 text-center shadow-sm">
        <span className="size-10 animate-spin rounded-full border-4 border-violet-200 border-t-violet-600" />
        <p className="font-semibold text-slate-900">Reading your resume…</p>
        <p className="text-sm text-slate-500">
          {resume.fileName} · this usually takes under a minute. You can leave this page; we&apos;ll keep going.
        </p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4 rounded-2xl bg-white p-6 shadow-sm">
      <div role="alert">
        <p className="font-semibold text-slate-900">We couldn&apos;t read {resume.fileName}</p>
        <p className="mt-1 text-sm text-rose-600">{resume.error ?? "Something went wrong while reading it."}</p>
        {retry.error && (
          <p className="mt-1 text-sm text-rose-600">
            {retry.error instanceof ApiError ? retry.error.message : "Retry failed."}
          </p>
        )}
      </div>
      <div className="flex flex-col gap-2 sm:flex-row">
        <button
          type="button"
          onClick={() => retry.mutate(resume.id)}
          disabled={retry.isPending}
          className="h-11 flex-1 rounded-lg bg-violet-600 px-4 font-semibold text-white hover:bg-violet-700 disabled:opacity-60"
        >
          {retry.isPending ? "Retrying…" : "Try again"}
        </button>
        <button
          type="button"
          onClick={onUploadAnother}
          className="h-11 flex-1 rounded-lg border border-slate-300 bg-white px-4 font-semibold text-slate-700 hover:bg-slate-50"
        >
          Upload a different file
        </button>
      </div>
    </div>
  );
}
