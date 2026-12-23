"use client";

import type { ReactNode } from "react";
import { SetupGate } from "@/components/layout/SetupGate";
import { useSession } from "@/modules/auth/api/auth.api";
import { paths } from "@/utils/path";
import { useCandidateProfile } from "../api/candidate.api";

// Matching needs a confirmed profile, so until the first resume is reviewed only onboarding is
// reachable. Afterwards onboarding stays open: it's also how a newer resume gets uploaded.
export function RequireProfile({ children }: { children: ReactNode }) {
  const { user } = useSession();
  const { data, error, refetch } = useCandidateProfile(user?.role.name === "JOB_SEEKER");

  return (
    <SetupGate
      done={data && data.activeResumeId !== null}
      error={error}
      onRetry={() => void refetch()}
      setupPath={paths.candidate.onboarding.path}
    >
      {children}
    </SetupGate>
  );
}
