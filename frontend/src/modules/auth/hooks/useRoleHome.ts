"use client";

import { useMyCompany } from "@/modules/company/api/company.api";
import { paths } from "@/utils/path";
import { useSession } from "../api/auth.api";

// Where the signed-in user belongs. null while that isn't known yet.
//   job seeker → the job feed · recruiter → their jobs, or company setup if they have no company
export function useRoleHome(): string | null {
  const { user } = useSession();
  const isRecruiter = user?.role.name === "RECRUITER";
  const company = useMyCompany(isRecruiter);

  if (!user) return null;
  if (user.role.name === "JOB_SEEKER") return paths.candidate.jobs.getHref();
  if (isRecruiter) {
    if (company.isPending) return null;
    // on a network error, go to jobs: the recruiter layout retries and corrects it
    return company.data === null ? paths.recruiter.companySetup.getHref() : paths.recruiter.jobs.getHref();
  }
  // ponytail: admins have no pages until Phase 3 (moderation); the landing page for now.
  return paths.landing.getHref();
}
