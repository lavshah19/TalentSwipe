import type { Metadata } from "next";
import { EmptyState } from "@/components/ui/EmptyState";

export const metadata: Metadata = { title: "Set up your company" };

// ponytail: placeholder until F03 (company setup form).
export default function Page() {
  return <EmptyState title="Set up your company">Create your company to start posting jobs.</EmptyState>;
}
