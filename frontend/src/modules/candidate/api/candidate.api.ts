"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { http } from "@/lib/api-client";
import type { ApiSuccess } from "@/modules/auth/types";
import type { CandidateProfile, ProfileBasicsInput } from "../types";
import type { ConfirmProfileInput } from "../utils/reviewValues";

type ProfileResponse = ApiSuccess<{ profile: CandidateProfile }>;
const profileOf = (r: { data: ProfileResponse }) => r.data.data.profile;

export const candidateApi = {
  me: () => http.get<ProfileResponse>("/api/candidates/me").then(profileOf),
  updateBasics: (input: ProfileBasicsInput) => http.patch<ProfileResponse>("/api/candidates/me", input).then(profileOf),
  confirm: (input: ConfirmProfileInput) =>
    http.post<ProfileResponse>("/api/candidates/me/profile/confirm", input).then(profileOf),
};

export const candidateKeys = {
  me: ["candidate", "me"] as const,
};

// The signed-in job seeker's profile. Only call it for job seekers (`enabled`).
export function useCandidateProfile(enabled = true) {
  return useQuery({ queryKey: candidateKeys.me, queryFn: candidateApi.me, enabled });
}

// Both answer with the whole updated profile: put it straight in the cache.
function useProfileMutation<TInput>(mutationFn: (input: TInput) => Promise<CandidateProfile>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: (profile) => queryClient.setQueryData(candidateKeys.me, profile),
  });
}

export const useUpdateProfileBasics = () => useProfileMutation(candidateApi.updateBasics);
export const useConfirmProfile = () => useProfileMutation(candidateApi.confirm);
