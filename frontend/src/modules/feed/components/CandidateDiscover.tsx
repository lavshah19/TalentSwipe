"use client";

import { useCallback } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { EmptyState } from "@/components/ui/EmptyState";
import { FullPageSpinner } from "@/components/ui/FullPageSpinner";
import { useJob } from "@/modules/job/api/job.api";
import { swipeApi } from "@/modules/swipe/api/swipe.api";
import { SwipeDeck } from "@/modules/swipe/components/SwipeDeck";
import type { SwipeDirection } from "@/modules/swipe/types";
import { paths } from "@/utils/path";
import { feedApi } from "../api/feed.api";
import type { CandidateFeedItem } from "../types";
import { CandidateFeedCard } from "./CandidateFeedCard";

const idOf = (i: CandidateFeedItem) => i.candidate.id;

// A recruiter swiping candidates for one of their open jobs.
export function CandidateDiscover() {
  const { id } = useParams<{ id: string }>();
  const { data: job, error } = useJob(id);
  const fetchBatch = useCallback(() => feedApi.candidates(id), [id]);
  const swipe = useCallback(
    (i: CandidateFeedItem, direction: SwipeDirection) => swipeApi.swipe({ jobId: id, candidateId: i.candidate.id, direction }),
    [id],
  );

  if (error) return <EmptyState title="Job not found" />;
  if (!job) return <FullPageSpinner />;
  if (job.status !== "OPEN") {
    return (
      <EmptyState title="This job isn't open">
        Publish it to find candidates.{" "}
        <Link href={paths.recruiter.jobs.getHref(job.status)} className="font-semibold text-violet-700 underline">
          Back to jobs
        </Link>
      </EmptyState>
    );
  }

  return (
    <div className="mx-auto flex w-full max-w-md flex-1 flex-col gap-4 px-4 py-4 md:py-8">
      <header>
        <Link href={paths.recruiter.jobs.getHref("OPEN")} className="text-sm font-medium text-violet-700">
          ← Jobs
        </Link>
        <h1 className="truncate text-xl font-bold text-slate-900">Candidates for {job.title}</h1>
      </header>
      <SwipeDeck
        fetchBatch={fetchBatch}
        idOf={idOf}
        swipe={swipe}
        renderCard={(item) => <CandidateFeedCard item={item} />}
        matchMessage={() => `This candidate liked ${job.title} too. Start the conversation!`}
        matchesHref={paths.recruiter.matches.getHref()}
        empty={<EmptyState title="No more candidates for now">New candidates who fit show up here.</EmptyState>}
      />
    </div>
  );
}
