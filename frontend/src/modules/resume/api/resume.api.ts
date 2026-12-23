"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { http } from "@/lib/api-client";
import { useSocketEvent } from "@/lib/socket";
import type { ApiSuccess } from "@/modules/auth/types";
import { NOTIFICATION_EVENT, type AppNotification } from "@/modules/notification/types";
import { RESUME_POLL_MS } from "../constant/resumeLimits";
import type { ResumeDraft, ResumeStatus, ResumeSummary } from "../types";

type ResumeResponse = ApiSuccess<{ resume: ResumeSummary }>;
const BASE = "/api/candidates/me/resumes";

export const resumeApi = {
  upload: (file: File, onProgress: (percent: number) => void) => {
    const form = new FormData();
    form.append("file", file);
    return http
      .post<ResumeResponse>(BASE, form, {
        onUploadProgress: (e) => onProgress(e.total ? Math.round((e.loaded / e.total) * 100) : 0),
      })
      .then((r) => r.data.data.resume);
  },
  get: (id: string) => http.get<ResumeResponse>(`${BASE}/${id}`).then((r) => r.data.data.resume),
  draft: (id: string) =>
    http.get<ApiSuccess<{ draft: ResumeDraft }>>(`${BASE}/${id}/draft`).then((r) => r.data.data.draft),
  retry: (id: string) => http.post<ResumeResponse>(`${BASE}/${id}/retry`).then((r) => r.data.data.resume),
};

export const resumeKeys = {
  one: (id: string) => ["resume", id] as const,
  draft: (id: string) => ["resume", id, "draft"] as const,
};

export const isBeingRead = (status: ResumeStatus | undefined) => status === "UPLOADED" || status === "PROCESSING";

// One resume, kept fresh while the AI reads it: the socket "notification" for this resume triggers
// a refetch right away, and polling every 5s covers a dropped socket.
export function useResume(id: string) {
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: resumeKeys.one(id),
    queryFn: () => resumeApi.get(id),
    refetchInterval: (q) => (isBeingRead(q.state.data?.status) ? RESUME_POLL_MS : false),
  });

  useSocketEvent<AppNotification>(NOTIFICATION_EVENT, (n) => {
    if (n.payload.resumeId === id) void queryClient.invalidateQueries({ queryKey: resumeKeys.one(id) });
  });
  return query;
}

export function useResumeDraft(id: string) {
  return useQuery({ queryKey: resumeKeys.draft(id), queryFn: () => resumeApi.draft(id), staleTime: Infinity });
}

export function useUploadResume() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ file, onProgress }: { file: File; onProgress: (percent: number) => void }) =>
      resumeApi.upload(file, onProgress),
    onSuccess: (resume) => queryClient.setQueryData(resumeKeys.one(resume.id), resume),
  });
}

export function useRetryResume() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: resumeApi.retry,
    onSuccess: (resume) => queryClient.setQueryData(resumeKeys.one(resume.id), resume),
  });
}
