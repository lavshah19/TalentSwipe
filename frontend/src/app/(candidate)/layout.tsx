"use client";

import { Suspense, type ReactNode } from "react";
import { FullPageSpinner } from "@/components/ui/FullPageSpinner";
import { AppShell, navItem, type NavItem } from "@/components/layout/AppShell";
import { BriefcaseIcon, ChatIcon, UserIcon } from "@/components/layout/NavIcons";
import { RequireAuth } from "@/modules/auth/components/Guards";
import { useCandidateProfile } from "@/modules/candidate/api/candidate.api";
import { RequireProfile } from "@/modules/candidate/components/RequireProfile";
import { paths } from "@/utils/path";

const NAV: NavItem[] = [
  navItem(paths.candidate.jobs, <BriefcaseIcon />),
  navItem(paths.candidate.matches, <ChatIcon />),
  navItem(paths.candidate.profile, <UserIcon />),
];

// Job seeker pages: /onboarding, /jobs, /matches, /profile. The (candidate) folder isn't part of
// the URL. Until the first profile is confirmed only onboarding is reachable, without the nav.
export default function CandidateLayout({ children }: { children: ReactNode }) {
  return (
    // Suspense: the gate and nav read the URL (usePathname), which a page with a dynamic [id]
    // only knows at request time. Without it, `next build` can't prerender those pages.
    <Suspense fallback={<FullPageSpinner />}>
    <RequireAuth roles={["JOB_SEEKER"]}>
      <RequireProfile>
        <CandidateShell>{children}</CandidateShell>
      </RequireProfile>
    </RequireAuth>
    </Suspense>
  );
}

function CandidateShell({ children }: { children: ReactNode }) {
  const { data } = useCandidateProfile(false); // already loaded by RequireProfile: read the cache
  return <AppShell nav={data?.activeResumeId ? NAV : []}>{children}</AppShell>;
}
