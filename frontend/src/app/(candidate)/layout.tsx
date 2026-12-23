"use client";

import type { ReactNode } from "react";
import { AppShell, navItem, type NavItem } from "@/components/layout/AppShell";
import { BriefcaseIcon, ChatIcon, UserIcon } from "@/components/layout/NavIcons";
import { RequireAuth } from "@/modules/auth/components/Guards";
import { paths } from "@/utils/path";

const NAV: NavItem[] = [
  navItem(paths.candidate.jobs, <BriefcaseIcon />),
  navItem(paths.candidate.matches, <ChatIcon />),
  navItem(paths.candidate.profile, <UserIcon />),
];

// Job seeker pages: /jobs, /matches, /profile. The (candidate) folder isn't part of the URL.
export default function CandidateLayout({ children }: { children: ReactNode }) {
  return (
    <RequireAuth roles={["JOB_SEEKER"]}>
      <AppShell nav={NAV}>{children}</AppShell>
    </RequireAuth>
  );
}
