import type { Metadata } from "next";
import { EmptyState } from "@/components/ui/EmptyState";

export const metadata: Metadata = { title: "Jobs" };

// ponytail: placeholder until F03 (recruiter jobs).
export default function Page() {
  return <EmptyState title="Jobs">Your company&apos;s jobs will appear here.</EmptyState>;
}
