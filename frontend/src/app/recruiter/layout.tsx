"use client";

import type { ReactNode } from "react";
import { AppShell, navItem, type NavItem } from "@/components/layout/AppShell";
import { BriefcaseIcon, BuildingIcon, ChatIcon } from "@/components/layout/NavIcons";
import { RequireAuth } from "@/modules/auth/components/Guards";
import { useMyCompany } from "@/modules/company/api/company.api";
import { RequireCompany } from "@/modules/company/components/RequireCompany";
import { paths } from "@/utils/path";

const NAV: NavItem[] = [
  navItem(paths.recruiter.jobs, <BriefcaseIcon />),
  navItem(paths.recruiter.matches, <ChatIcon />),
  navItem(paths.recruiter.company, <BuildingIcon />),
];

// Recruiter pages under /recruiter. Until the company exists there's nothing to navigate to,
// so the setup page gets the frame without the nav.
export default function RecruiterLayout({ children }: { children: ReactNode }) {
  return (
    <RequireAuth roles={["RECRUITER"]}>
      <RequireCompany>
        <RecruiterShell>{children}</RecruiterShell>
      </RequireCompany>
    </RequireAuth>
  );
}

function RecruiterShell({ children }: { children: ReactNode }) {
  const { data } = useMyCompany(false); // already loaded by RequireCompany: read the cache
  return <AppShell nav={data ? NAV : []}>{children}</AppShell>;
}
