import type { Metadata } from "next";
import { EmptyState } from "@/components/ui/EmptyState";

export const metadata: Metadata = { title: "Jobs" };

// ponytail: placeholder until F04 (swipe deck).
export default function Page() {
  return <EmptyState title="Jobs">Your job feed will appear here.</EmptyState>;
}
