"use client";

import { useState, type ChangeEvent } from "react";
import { ApiError } from "@/lib/api-client";
import { useUploadResume } from "../api/resume.api";
import { RESUME_ACCEPT, RESUME_MAX_BYTES } from "../constant/resumeLimits";
import type { ResumeSummary } from "../types";

// Pick a PDF (tap, click or drop onto the box) → upload with a progress bar.
export function ResumeUpload({ onUploaded }: { onUploaded: (resume: ResumeSummary) => void }) {
  const upload = useUploadResume();
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);

  function onPick(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = ""; // picking the same file again should still fire onChange
    if (!file) return;
    if (file.type !== "application/pdf") return setError("Please choose a PDF file.");
    if (file.size > RESUME_MAX_BYTES) return setError("That file is over 5 MB. Please choose a smaller PDF.");

    setError(null);
    setProgress(0);
    upload.mutate(
      { file, onProgress: setProgress },
      {
        onSuccess: onUploaded,
        onError: (err) => setError(err instanceof ApiError ? err.message : "Upload failed. Please try again."),
      },
    );
  }

  return (
    <div className="flex flex-col gap-3">
      <label
        className={`relative flex min-h-48 cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed p-6 text-center transition focus-within:ring-4 focus-within:ring-violet-100 ${
          upload.isPending ? "border-violet-300 bg-violet-50" : "border-slate-300 bg-white hover:border-violet-400"
        }`}
      >
        <span className="font-semibold text-slate-900">
          {upload.isPending ? "Uploading…" : "Choose your resume"}
        </span>
        <span className="text-sm text-slate-500">PDF, up to 5 MB. Tap to pick, or drop it here.</span>
        {/* covers the whole box, so a dropped file lands on the input natively */}
        <input
          type="file"
          accept={RESUME_ACCEPT}
          onChange={onPick}
          disabled={upload.isPending}
          className="absolute inset-0 cursor-pointer opacity-0"
        />
      </label>
      {upload.isPending && (
        <progress value={progress} max={100} aria-label="Upload progress" className="h-2 w-full accent-violet-600">
          {progress}%
        </progress>
      )}
      {error && (
        <p role="alert" className="text-sm text-rose-600">
          {error}
        </p>
      )}
    </div>
  );
}
