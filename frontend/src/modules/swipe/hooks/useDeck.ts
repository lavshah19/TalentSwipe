"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { PREFETCH_WHEN_LEFT } from "../constant/deck";
import type { SwipeDirection, SwipeResult } from "../types";

interface DeckOptions<T> {
  // the next cards, best first; the API never returns already-swiped ones
  fetchBatch: () => Promise<T[]>;
  idOf: (item: T) => string;
  swipe: (item: T, direction: SwipeDirection) => Promise<SwipeResult>;
  onMatch: (result: SwipeResult, item: T) => void;
}

// The cards in hand, with optimistic swipes:
// - the top card leaves at once; if the request fails it comes back on top, with the error
// - every id ever shown is remembered, so a refetch that races a pending swipe adds no duplicates
// - a few cards before the end, the next batch is fetched
// Changing filters = a new deck: remount with a React `key`.
export function useDeck<T>({ fetchBatch, idOf, swipe, onMatch }: DeckOptions<T>) {
  const [cards, setCards] = useState<T[]>([]);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [exhausted, setExhausted] = useState(false);
  const [swipeError, setSwipeError] = useState<string | null>(null);
  const seen = useRef(new Set<string>());
  const loading = useRef(false);

  const loadMore = useCallback(async () => {
    if (loading.current) return;
    loading.current = true;
    try {
      const batch = await fetchBatch();
      const fresh = batch.filter((item) => !seen.current.has(idOf(item)));
      fresh.forEach((item) => seen.current.add(idOf(item)));
      setCards((current) => [...current, ...fresh]);
      // ponytail: an empty batch = the end. A batch of only pending swipes isn't the end; the
      // next swipe asks again.
      setExhausted(batch.length === 0);
      setStatus("ready");
    } catch {
      setStatus((s) => (s === "loading" ? "error" : s)); // a failed prefetch keeps the deck usable
    } finally {
      loading.current = false;
    }
  }, [fetchBatch, idOf]);

  useEffect(() => {
    void loadMore();
  }, [loadMore]);

  async function decide(direction: SwipeDirection) {
    const top = cards[0];
    if (!top) return;
    setSwipeError(null);
    setCards((current) => current.slice(1));
    try {
      const result = await swipe(top, direction);
      if (result.matched) onMatch(result, top);
    } catch (err) {
      setCards((current) => [top, ...current]); // put it back on top
      setSwipeError(`That swipe didn't go through${err instanceof Error ? ` (${err.message})` : ""}. Try again.`);
      return;
    }
    if (cards.length - 1 <= PREFETCH_WHEN_LEFT && !exhausted) void loadMore();
  }

  const retry = () => {
    setStatus("loading");
    void loadMore();
  };

  return { cards, status, exhausted, swipeError, decide, retry };
}
