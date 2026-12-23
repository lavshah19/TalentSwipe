import type { Metadata } from "next";
import { CompanySettings } from "@/modules/company/components/CompanySettings";

export const metadata: Metadata = { title: "Company" };

export default function CompanyPage() {
  return <CompanySettings />;
}
