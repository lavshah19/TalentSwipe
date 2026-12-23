"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { http } from "@/lib/api-client";
import type { ApiSuccess } from "@/modules/auth/types";
import type { Job, JobAction, JobInput, JobStatus } from "../types";

type JobResponse = ApiSuccess<{ job: Job }>;
const jobOf = (r: { data: JobResponse }) => r.data.data.job;

export const jobApi = {
  listMine: (status: JobStatus) =>
    http.get<ApiSuccess<{ jobs: Job[] }>>("/api/jobs/mine", { params: { status } }).then((r) => r.data.data.jobs),
  get: (id: string) => http.get<JobResponse>(`/api/jobs/${id}`).then(jobOf),
  create: (input: JobInput) => http.post<JobResponse>("/api/jobs", input).then(jobOf),
  update: (id: string, input: Partial<JobInput>) => http.patch<JobResponse>(`/api/jobs/${id}`, input).then(jobOf),
  act: (id: string, action: JobAction) => http.post<JobResponse>(`/api/jobs/${id}/${action}`).then(jobOf),
};

export const jobKeys = {
  all: ["jobs"] as const,
  mine: (status: JobStatus) => ["jobs", "mine", status] as const,
  one: (id: string) => ["jobs", "one", id] as const,
};

export function useMyJobs(status: JobStatus) {
  return useQuery({ queryKey: jobKeys.mine(status), queryFn: () => jobApi.listMine(status) });
}

export function useJob(id: string) {
  return useQuery({ queryKey: jobKeys.one(id), queryFn: () => jobApi.get(id) });
}

// Every change can move a job between status tabs: refresh all job lists, cache the job itself.
function useJobMutation<TVars>(mutationFn: (vars: TVars) => Promise<Job>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: (job) => {
      queryClient.setQueryData(jobKeys.one(job.id), job);
      return queryClient.invalidateQueries({ queryKey: ["jobs", "mine"] });
    },
  });
}

export const useCreateJob = () => useJobMutation(jobApi.create);
export const useUpdateJob = () =>
  useJobMutation(({ id, input }: { id: string; input: Partial<JobInput> }) => jobApi.update(id, input));
export const useJobAction = () =>
  useJobMutation(({ id, action }: { id: string; action: JobAction }) => jobApi.act(id, action));
