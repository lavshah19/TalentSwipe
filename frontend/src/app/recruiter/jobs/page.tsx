import { Suspense } from "react";
import type { Metadata } from "next";
import { FullPageSpinner } from "@/components/ui/FullPageSpinner";
import { JobList } from "@/modules/job/components/JobList";

export const metadata: Metadata = { title: "Jobs" };

// Suspense: JobList reads ?status= (useSearchParams), which isn't known when prerendering.
export default function RecruiterJobsPage() {
  return (
    <Suspense fallback={<FullPageSpinner />}>
      <JobList />
    </Suspense>
  );
}
