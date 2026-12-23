import type { Metadata } from "next";
import { EmptyState } from "@/components/ui/EmptyState";

export const metadata: Metadata = { title: "Company" };

// ponytail: placeholder until F03 (company page).
export default function Page() {
  return <EmptyState title="Company">Your company profile.</EmptyState>;
}
