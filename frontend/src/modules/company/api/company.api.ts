"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ApiError, http } from "@/lib/api-client";
import type { ApiSuccess } from "@/modules/auth/types";
import type { Company, CompanySize, MyCompany } from "../types";

// What create/update send; null clears an optional field.
export type CompanyInput = Pick<Company, "name" | "description" | "website" | "industry" | "location"> & {
  size: CompanySize | null;
};

type CompanyResponse = ApiSuccess<{ company: Company }>;

export const companyApi = {
  // null = this recruiter hasn't created (or joined) a company yet: the API answers 403.
  mine: () =>
    http
      .get<ApiSuccess<MyCompany>>("/api/companies/me")
      .then((r) => r.data.data)
      .catch((err: unknown) => {
        if (err instanceof ApiError && err.status === 403) return null;
        throw err;
      }),
  create: (input: CompanyInput) => http.post<CompanyResponse>("/api/companies", input).then((r) => r.data.data.company),
  update: (input: CompanyInput) => http.patch<CompanyResponse>("/api/companies/me", input).then((r) => r.data.data.company),
};

export const companyKeys = {
  mine: ["company", "mine"] as const,
};

// The signed-in recruiter's company. Only call it for recruiters (`enabled`).
export function useMyCompany(enabled = true) {
  return useQuery({ queryKey: companyKeys.mine, queryFn: companyApi.mine, enabled });
}

// The creator becomes the company admin. Writing the cache lets RequireCompany move on to jobs.
export function useCreateCompany() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: companyApi.create,
    onSuccess: (company) => queryClient.setQueryData<MyCompany>(companyKeys.mine, { company, isCompanyAdmin: true }),
  });
}

export function useUpdateCompany() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: companyApi.update,
    onSuccess: (company) =>
      queryClient.setQueryData<MyCompany | null>(companyKeys.mine, (old) => old && { ...old, company }),
  });
}
