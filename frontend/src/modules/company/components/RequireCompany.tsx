"use client";

import type { ReactNode } from "react";
import { SetupGate } from "@/components/layout/SetupGate";
import { useSession } from "@/modules/auth/api/auth.api";
import { paths } from "@/utils/path";
import { useMyCompany } from "../api/company.api";

// Recruiter pages need a company; without one only the setup page is reachable, and with one the
// setup page sends you on to your jobs. Goes inside <RequireAuth roles={["RECRUITER"]}>.
export function RequireCompany({ children }: { children: ReactNode }) {
  const { user } = useSession();
  const { data, error, refetch } = useMyCompany(user?.role.name === "RECRUITER");

  return (
    <SetupGate
      done={data === undefined ? undefined : data !== null}
      error={error}
      onRetry={() => void refetch()}
      setupPath={paths.recruiter.companySetup.path}
      donePath={paths.recruiter.jobs.getHref()}
    >
      {children}
    </SetupGate>
  );
}
