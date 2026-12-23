// Mirrors GET /api/companies/me (backend/src/modules/company).
export interface Company {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  website: string | null;
  logoKey: string | null;
  industry: string | null;
  size: string | null;
  location: string | null;
}

export interface MyCompany {
  company: Company;
  isCompanyAdmin: boolean;
}
