"use client";

import { useEffect, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import { FullPageSpinner } from "@/components/ui/FullPageSpinner";
import { ServerUnreachable } from "@/components/ui/ServerUnreachable";
import { useSession } from "@/modules/auth/api/auth.api";
import { paths } from "@/utils/path";
import { useMyCompany } from "../api/company.api";

// Recruiter pages need a company; without one, only the setup page is reachable (and with one,
// the setup page sends you on to your jobs). Goes inside <RequireAuth roles={["RECRUITER"]}>.
// Only acts for recruiters: for anyone else RequireAuth is already redirecting.
export function RequireCompany({ children }: { children: ReactNode }) {
  const { user } = useSession();
  const isRecruiter = user?.role.name === "RECRUITER";
  const { data: company, error, refetch } = useMyCompany(isRecruiter);
  const router = useRouter();
  const onSetup = usePathname() === paths.recruiter.companySetup.path;
  const known = company !== undefined;
  const misplaced = known && (company === null) !== onSetup;

  useEffect(() => {
    if (!isRecruiter || !misplaced) return;
    router.replace(onSetup ? paths.recruiter.jobs.getHref() : paths.recruiter.companySetup.getHref());
  }, [isRecruiter, misplaced, onSetup, router]);

  if (error) return <ServerUnreachable onRetry={() => void refetch()} />;
  const ready = known && !misplaced;
  return (
    <>
      {!ready && <FullPageSpinner />}
      <div hidden={!ready} className="contents">
        {children}
      </div>
    </>
  );
}
