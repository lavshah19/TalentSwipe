import type { Metadata } from "next";
import { EmptyState } from "@/components/ui/EmptyState";

export const metadata: Metadata = { title: "Profile" };

// ponytail: placeholder until F02 (onboarding + resume review).
export default function Page() {
  return <EmptyState title="Profile">Upload your resume to build your profile.</EmptyState>;
}
