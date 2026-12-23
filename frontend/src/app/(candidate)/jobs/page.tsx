import type { Metadata } from "next";
import { JobFeed } from "@/modules/feed/components/JobFeed";

export const metadata: Metadata = { title: "Jobs" };

export default function JobsPage() {
  return <JobFeed />;
}
