// What every company-scoped query needs to know about the signed-in recruiter.
export interface RecruiterContext {
  recruiterId: string;
  companyId: string;
  isCompanyAdmin: boolean;
}
