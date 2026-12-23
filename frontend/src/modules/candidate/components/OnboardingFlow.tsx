"use client";

import { useLayoutEffect, useState } from "react";
import Link from "next/link";
import { FullPageSpinner } from "@/components/ui/FullPageSpinner";
import { useResume } from "@/modules/resume/api/resume.api";
import { ResumeStatusCard } from "@/modules/resume/components/ResumeStatusCard";
import { ResumeUpload } from "@/modules/resume/components/ResumeUpload";
import { paths } from "@/utils/path";
import { useCandidateProfile } from "../api/candidate.api";
import type { CandidateProfile } from "../types";
import { BasicsForm } from "./BasicsForm";
import { ReviewForm } from "./ReviewForm";

const STEPS = ["Basics", "Resume", "Review", "Done"] as const;
type Step = (typeof STEPS)[number];

// basics → upload → (AI reads it) → review → done. Also "upload a newer resume" from /profile.
// The step comes from server state where it can, so a reload mid-way lands back in the same place.
export function OnboardingFlow() {
  const { data: profile } = useCandidateProfile();
  const [basicsDone, setBasicsDone] = useState(false);
  // undefined = carry on with an unfinished upload, if any · null = the user wants a fresh upload
  const [resumeId, setResumeId] = useState<string | null | undefined>(undefined);
  const [confirmed, setConfirmed] = useState(false);

  // Next.js keeps this page alive (hidden) after you leave it. Drop the "Done" step then, so
  // "Upload a newer resume" opens on a fresh upload. Unfinished steps are kept on purpose.
  useLayoutEffect(() => () => setConfirmed(false), []);

  if (!profile) return <FullPageSpinner />;
  const returning = profile.activeResumeId !== null;
  const unfinished = profile.latestResume?.id !== profile.activeResumeId ? profile.latestResume?.id : undefined;
  const currentResume = resumeId === undefined ? unfinished : resumeId;

  let content;
  let step: Step;
  if (confirmed) {
    step = "Done";
    content = <Done />;
  } else if (currentResume) {
    step = "Review";
    content = (
      <ResumeStep
        id={currentResume}
        profile={profile}
        onUploadAnother={() => setResumeId(null)}
        onConfirmed={() => {
          setConfirmed(true);
          setResumeId(undefined); // confirmed now, so no longer "in progress"
        }}
      />
    );
  } else if (basicsDone || returning) {
    step = "Resume";
    content = <ResumeUpload onUploaded={(r) => setResumeId(r.id)} />;
  } else {
    step = "Basics";
    content = <BasicsForm profile={profile} submitLabel="Continue" onSaved={() => setBasicsDone(true)} />;
  }

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-6 px-4 py-6 md:py-10">
      <header className="flex flex-col gap-4">
        <h1 className="text-2xl font-bold text-slate-900">
          {returning ? "Update your profile from a new resume" : "Let's set up your profile"}
        </h1>
        <Stepper current={step} />
      </header>
      {content}
    </div>
  );
}

// The upload is being read, failed, or ready to review.
function ResumeStep({
  id,
  profile,
  onUploadAnother,
  onConfirmed,
}: {
  id: string;
  profile: CandidateProfile;
  onUploadAnother: () => void;
  onConfirmed: () => void;
}) {
  const { data: resume, error } = useResume(id);
  if (error) {
    return (
      <div role="alert" className="flex flex-col gap-3 rounded-2xl bg-white p-6 shadow-sm">
        <p className="text-rose-600">We couldn&apos;t load that resume.</p>
        <button type="button" onClick={onUploadAnother} className="h-11 rounded-lg bg-violet-600 px-4 font-semibold text-white">
          Upload a resume
        </button>
      </div>
    );
  }
  if (!resume) return <FullPageSpinner />;
  if (resume.status !== "PROCESSED") return <ResumeStatusCard resume={resume} onUploadAnother={onUploadAnother} />;
  return <ReviewForm resumeId={id} profile={profile} onConfirmed={onConfirmed} />;
}

function Stepper({ current }: { current: Step }) {
  const at = STEPS.indexOf(current);
  return (
    <ol className="grid grid-cols-4 gap-2" aria-label="Progress">
      {STEPS.map((s, i) => (
        <li key={s} aria-current={i === at ? "step" : undefined} className="flex flex-col gap-1.5">
          <span className={`h-1.5 rounded-full ${i <= at ? "bg-violet-600" : "bg-slate-200"}`} />
          <span className={`text-xs font-medium ${i === at ? "text-violet-700" : "text-slate-500"}`}>{s}</span>
        </li>
      ))}
    </ol>
  );
}

function Done() {
  return (
    <div className="flex flex-col items-center gap-4 rounded-2xl bg-white p-8 text-center shadow-sm">
      <p className="text-4xl" aria-hidden>
        🎉
      </p>
      <h2 className="text-xl font-bold text-slate-900">You&apos;re all set</h2>
      <p className="text-slate-600">Your profile is live. Start swiping on jobs picked for you.</p>
      <Link
        href={paths.candidate.jobs.getHref()}
        className="flex h-11 w-full items-center justify-center rounded-lg bg-violet-600 px-4 font-semibold text-white hover:bg-violet-700 sm:w-auto"
      >
        See my jobs
      </Link>
    </div>
  );
}
