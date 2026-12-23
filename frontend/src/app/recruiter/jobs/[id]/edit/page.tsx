import type { Metadata } from "next";
import { EditJob } from "@/modules/job/components/EditJob";

export const metadata: Metadata = { title: "Edit job" };

export default function Page() {
  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-6 md:py-10">
      <h1 className="text-2xl font-bold text-slate-900">Edit job</h1>
      <EditJob />
    </div>
  );
}
