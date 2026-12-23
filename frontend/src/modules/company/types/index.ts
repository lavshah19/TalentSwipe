// Mirrors GET /api/companies/me (backend/src/modules/company).
export type CompanySize = "SIZE_1_10" | "SIZE_11_50" | "SIZE_51_200" | "SIZE_201_1000" | "SIZE_1000_PLUS";

export interface Company {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  website: string | null;
  logoKey: string | null;
  industry: string | null;
  size: CompanySize | null;
  location: string | null;
}

export interface MyCompany {
  company: Company;
  isCompanyAdmin: boolean;
}
