import type { Metadata } from "next";
import { EmptyState } from "@/components/ui/EmptyState";

export const metadata: Metadata = { title: "Matches" };

// ponytail: placeholder until F05 (matches + chat).
export default function Page() {
  return <EmptyState title="Matches">Jobs that liked you back show up here.</EmptyState>;
}
