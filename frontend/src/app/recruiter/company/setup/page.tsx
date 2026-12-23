import type { Metadata } from "next";
import { CompanyForm } from "@/modules/company/components/CompanyForm";

export const metadata: Metadata = { title: "Set up your company" };

// Forced on first login until a company exists (RequireCompany), then it forwards to jobs.
export default function CompanySetupPage() {
  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-6 px-4 py-6 md:py-10">
      <header>
        <h1 className="text-2xl font-bold text-slate-900">Set up your company</h1>
        <p className="mt-1 text-slate-600">Jobs are posted under your company. You can change this later.</p>
      </header>
      <CompanyForm />
    </div>
  );
}
