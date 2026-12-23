"use client";

import { useCallback, useState } from "react";
import { EXPERIENCE_LEVEL_LABELS, WORK_MODE_LABELS, optionsOf, type ExperienceLevel, type WorkMode } from "@/constant/enums";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";
import { EmptyState } from "@/components/ui/EmptyState";
import { swipeApi } from "@/modules/swipe/api/swipe.api";
import { SwipeDeck } from "@/modules/swipe/components/SwipeDeck";
import type { SwipeDirection } from "@/modules/swipe/types";
import { paths } from "@/utils/path";
import { feedApi } from "../api/feed.api";
import type { JobFeedFilters, JobFeedItem } from "../types";
import { JobFeedCard } from "./JobFeedCard";

const selectClass = "h-10 rounded-lg border border-slate-300 bg-white px-2 text-sm text-slate-700";
const idOf = (i: JobFeedItem) => i.job.id;
const swipe = (i: JobFeedItem, direction: SwipeDirection) => swipeApi.swipe({ jobId: i.job.id, direction });

// The job seeker's deck, with filters on top. A filter change starts a fresh deck (key).
export function JobFeed() {
  const [workMode, setWorkMode] = useState<WorkMode | "">("");
  const [level, setLevel] = useState<ExperienceLevel | "">("");
  const [typed, setTyped] = useState("");
  const location = useDebouncedValue(typed.trim(), 400);
  // stable per filter set, so the deck doesn't refetch on every render
  const fetchBatch = useCallback(() => {
    const filters: JobFeedFilters = {
      workMode: workMode || undefined,
      experienceLevel: level || undefined,
      location: location || undefined,
    };
    return feedApi.jobs(filters);
  }, [workMode, level, location]);
  const filterKey = `${workMode}|${level}|${location}`;
  const hasFilters = filterKey !== "||";

  return (
    <div className="mx-auto flex w-full max-w-md flex-1 flex-col gap-4 px-4 py-4 md:py-8">
      <form role="search" onSubmit={(e) => e.preventDefault()} className="grid grid-cols-3 gap-2">
        <select aria-label="Work mode" value={workMode} onChange={(e) => setWorkMode(e.target.value as WorkMode | "")} className={selectClass}>
          <option value="">Any mode</option>
          {optionsOf(WORK_MODE_LABELS).map(([v, l]) => (
            <option key={v} value={v}>
              {l}
            </option>
          ))}
        </select>
        <select aria-label="Level" value={level} onChange={(e) => setLevel(e.target.value as ExperienceLevel | "")} className={selectClass}>
          <option value="">Any level</option>
          {optionsOf(EXPERIENCE_LEVEL_LABELS).map(([v, l]) => (
            <option key={v} value={v}>
              {l}
            </option>
          ))}
        </select>
        <input
          aria-label="Location"
          placeholder="Location"
          value={typed}
          onChange={(e) => setTyped(e.target.value)}
          maxLength={100}
          className={`${selectClass} min-w-0`}
        />
      </form>

      <SwipeDeck
        key={filterKey}
        fetchBatch={fetchBatch}
        idOf={idOf}
        swipe={swipe}
        renderCard={(item) => <JobFeedCard item={item} />}
        matchMessage={(i) => `${i.job.company.name} liked you back for ${i.job.title}. Say hello!`}
        matchesHref={paths.candidate.matches.getHref()}
        empty={
          <EmptyState title="No more jobs for now">
            {hasFilters ? "Try loosening your filters." : "New jobs show up here as companies post them. Check back soon."}
          </EmptyState>
        }
      />
    </div>
  );
}
