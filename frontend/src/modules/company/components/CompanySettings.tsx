"use client";

import { FullPageSpinner } from "@/components/ui/FullPageSpinner";
import { useMyCompany } from "../api/company.api";
import { CompanyForm } from "./CompanyForm";

// Company admins edit the company; other recruiters of the company only see that it exists.
export function CompanySettings() {
  const { data } = useMyCompany();
  if (!data) return <FullPageSpinner />;

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-6 px-4 py-6 md:py-10">
      <h1 className="text-2xl font-bold text-slate-900">{data.company.name}</h1>
      {data.isCompanyAdmin ? (
        <CompanyForm company={data.company} />
      ) : (
        <p className="rounded-lg bg-slate-100 p-4 text-slate-600">Only your company&apos;s admin can edit these details.</p>
      )}
    </div>
  );
}
