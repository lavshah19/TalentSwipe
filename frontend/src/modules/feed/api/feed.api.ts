import { http } from "@/lib/api-client";
import type { ApiSuccess } from "@/modules/auth/types";
import type { CandidateFeedItem, JobFeedFilters, JobFeedItem } from "../types";

type Items<T> = ApiSuccess<{ items: T[] }>;

// Not TanStack queries on purpose: a deck is consumed card by card (see swipe/hooks/useDeck).
export const feedApi = {
  jobs: (filters: JobFeedFilters) =>
    http.get<Items<JobFeedItem>>("/api/feed/jobs", { params: filters }).then((r) => r.data.data.items),
  candidates: (jobId: string) =>
    http.get<Items<CandidateFeedItem>>(`/api/jobs/${jobId}/feed`).then((r) => r.data.data.items),
};
