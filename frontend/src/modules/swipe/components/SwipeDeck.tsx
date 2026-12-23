"use client";

import { useEffect, useEffectEvent, useState, type ReactNode } from "react";
import { FullPageSpinner } from "@/components/ui/FullPageSpinner";
import { ServerUnreachable } from "@/components/ui/ServerUnreachable";
import { FLY_OUT_MS } from "../constant/deck";
import { useDeck } from "../hooks/useDeck";
import type { SwipeDirection, SwipeResult } from "../types";
import { MatchDialog } from "./MatchDialog";
import { SwipeCard } from "./SwipeCard";

interface SwipeDeckProps<T> {
  fetchBatch: () => Promise<T[]>;
  idOf: (item: T) => string;
  swipe: (item: T, direction: SwipeDirection) => Promise<SwipeResult>;
  renderCard: (item: T) => ReactNode;
  // what the "It's a match!" dialog says and links to
  matchMessage: (item: T) => string;
  matchesHref: string;
  empty: ReactNode;
}

// Shared by the candidate's job feed and the recruiter's candidate discovery. Swipe by dragging,
// with the Pass / Like buttons, or with ← / → on a keyboard.
export function SwipeDeck<T>({ fetchBatch, idOf, swipe, renderCard, matchMessage, matchesHref, empty }: SwipeDeckProps<T>) {
  const [match, setMatch] = useState<T | null>(null);
  const deck = useDeck({ fetchBatch, idOf, swipe, onMatch: (_r, item) => setMatch(item) });
  const [flyOut, setFlyOut] = useState<SwipeDirection | null>(null);
  const top = deck.cards[0];

  // buttons and keys: animate the card out first, then swipe
  function swipeTop(direction: SwipeDirection) {
    if (!top || flyOut) return;
    setFlyOut(direction);
    setTimeout(() => {
      setFlyOut(null);
      void deck.decide(direction);
    }, FLY_OUT_MS);
  }

  const onKey = useEffectEvent((e: KeyboardEvent) => {
    const typing = e.target instanceof Element && e.target.closest("input, select, textarea");
    if (match || typing) return;
    if (e.key === "ArrowLeft") swipeTop("LEFT");
    if (e.key === "ArrowRight") swipeTop("RIGHT");
  });
  useEffect(() => {
    const listener = (e: KeyboardEvent) => onKey(e);
    window.addEventListener("keydown", listener);
    return () => window.removeEventListener("keydown", listener);
  }, []);

  if (deck.status === "loading") return <FullPageSpinner />;
  if (deck.status === "error") return <ServerUnreachable onRetry={deck.retry} />;

  return (
    <div className="flex flex-1 flex-col items-center gap-4">
      {top ? (
        <>
          {/* card height = screen minus everything else on it, so the buttons stay visible:
              phones also have the top bar and the bottom tab bar */}
          <div className="relative h-[max(18rem,min(34rem,calc(100dvh-20rem)))] w-full max-w-md md:h-[max(18rem,min(34rem,calc(100dvh-15rem)))]">
            {/* the next card peeks out behind, so the deck feels like a stack */}
            {deck.cards[1] && (
              <div aria-hidden className="absolute inset-0 translate-y-2 scale-95 opacity-60">
                {renderCard(deck.cards[1])}
              </div>
            )}
            <SwipeCard key={idOf(top)} flyOut={flyOut} onSwiped={(d) => void deck.decide(d)}>
              {renderCard(top)}
            </SwipeCard>
          </div>
          {deck.swipeError && (
            <p role="alert" className="text-sm text-rose-600">
              {deck.swipeError}
            </p>
          )}
          <div className="flex items-center gap-6">
            <button
              type="button"
              onClick={() => swipeTop("LEFT")}
              aria-label="Pass"
              aria-keyshortcuts="ArrowLeft"
              className="flex size-16 items-center justify-center rounded-full bg-white text-3xl text-rose-500 shadow-md hover:bg-rose-50"
            >
              ✕
            </button>
            <button
              type="button"
              onClick={() => swipeTop("RIGHT")}
              aria-label="Like"
              aria-keyshortcuts="ArrowRight"
              className="flex size-16 items-center justify-center rounded-full bg-white text-3xl text-emerald-500 shadow-md hover:bg-emerald-50"
            >
              ♥
            </button>
          </div>
          <p className="hidden text-xs text-slate-400 md:block">Tip: use ← and → on your keyboard.</p>
        </>
      ) : (
        empty
      )}
      <MatchDialog
        open={match !== null}
        message={match ? matchMessage(match) : ""}
        matchesHref={matchesHref}
        onClose={() => setMatch(null)}
      />
    </div>
  );
}

