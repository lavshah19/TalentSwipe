"use client";

import { useRef, useState, type PointerEvent, type ReactNode } from "react";
import { FLY_OUT_MS, SWIPE_THRESHOLD_PX } from "../constant/deck";
import type { SwipeDirection } from "../types";

// The top card: drag it (mouse, touch or pen; one set of pointer events) past the threshold to
// swipe, or let go early to snap back. `flyOut` animates a swipe started by a button or key.
export function SwipeCard({
  children,
  flyOut,
  onSwiped,
}: {
  children: ReactNode;
  flyOut: SwipeDirection | null;
  onSwiped: (direction: SwipeDirection) => void;
}) {
  const [dx, setDx] = useState(0);
  const [dragging, setDragging] = useState(false);
  const startX = useRef(0);

  function onPointerDown(e: PointerEvent<HTMLDivElement>) {
    if ((e.target as HTMLElement).closest("a, button")) return; // let links and buttons work
    e.currentTarget.setPointerCapture(e.pointerId);
    startX.current = e.clientX;
    setDragging(true);
  }

  function onPointerMove(e: PointerEvent<HTMLDivElement>) {
    if (dragging) setDx(e.clientX - startX.current);
  }

  function onPointerUp() {
    if (!dragging) return;
    setDragging(false);
    if (Math.abs(dx) < SWIPE_THRESHOLD_PX) return setDx(0);
    const direction = dx > 0 ? "RIGHT" : "LEFT";
    setDx(direction === "RIGHT" ? window.innerWidth : -window.innerWidth);
    setTimeout(() => onSwiped(direction), FLY_OUT_MS);
  }

  const x = flyOut ? (flyOut === "RIGHT" ? 1 : -1) * 1000 : dx;
  const hint = Math.min(Math.abs(x) / SWIPE_THRESHOLD_PX, 1);

  return (
    <div
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      style={{
        transform: `translateX(${x}px) rotate(${x / 25}deg)`,
        transition: dragging ? "none" : `transform ${FLY_OUT_MS}ms ease-out`,
      }}
      // touch-pan-y: vertical scrolling still works on phones, horizontal moves drag the card
      className="relative h-full cursor-grab touch-pan-y select-none active:cursor-grabbing"
    >
      {children}
      <span
        aria-hidden
        style={{ opacity: x > 0 ? hint : 0 }}
        className="pointer-events-none absolute top-6 left-6 -rotate-12 rounded-lg border-4 border-emerald-500 px-3 py-1 text-2xl font-black text-emerald-500"
      >
        LIKE
      </span>
      <span
        aria-hidden
        style={{ opacity: x < 0 ? hint : 0 }}
        className="pointer-events-none absolute top-6 right-6 rotate-12 rounded-lg border-4 border-rose-500 px-3 py-1 text-2xl font-black text-rose-500"
      >
        PASS
      </span>
    </div>
  );
}
