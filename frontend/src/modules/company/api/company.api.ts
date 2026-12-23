"use client";

import { useQuery } from "@tanstack/react-query";
import { ApiError, http } from "@/lib/api-client";
import type { ApiSuccess } from "@/modules/auth/types";
import type { MyCompany } from "../types";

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
};

export const companyKeys = {
  mine: ["company", "mine"] as const,
};

// The signed-in recruiter's company. Only call it for recruiters (`enabled`).
export function useMyCompany(enabled = true) {
  return useQuery({ queryKey: companyKeys.mine, queryFn: companyApi.mine, enabled });
}
