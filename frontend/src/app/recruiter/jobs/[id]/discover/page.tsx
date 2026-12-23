import type { Metadata } from "next";
import { CandidateDiscover } from "@/modules/feed/components/CandidateDiscover";

export const metadata: Metadata = { title: "Find candidates" };

export default function DiscoverPage() {
  return <CandidateDiscover />;
}
