"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";

// "It's a match!": a native <dialog> (focus trap, Esc to close and the backdrop come for free).
export function MatchDialog({
  open,
  message,
  matchesHref,
  onClose,
}: {
  open: boolean;
  message: string;
  matchesHref: string;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (open) ref.current?.showModal();
    else ref.current?.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      aria-labelledby="match-title"
      className="m-auto w-[min(24rem,calc(100%-2rem))] rounded-2xl p-6 text-center backdrop:bg-violet-950/60"
    >
      <p className="text-5xl" aria-hidden>
        🎉
      </p>
      <h2 id="match-title" className="mt-2 text-2xl font-bold text-violet-700">
        It&apos;s a match!
      </h2>
      <p className="mt-2 text-slate-600">{message}</p>
      <div className="mt-6 flex flex-col gap-2">
        <Link
          href={matchesHref}
          className="flex h-11 items-center justify-center rounded-lg bg-violet-600 font-semibold text-white hover:bg-violet-700"
        >
          Go to matches
        </Link>
        <button
          type="button"
          onClick={onClose}
          className="h-11 rounded-lg border border-slate-300 font-semibold text-slate-700 hover:bg-slate-50"
        >
          Keep swiping
        </button>
      </div>
    </dialog>
  );
}
