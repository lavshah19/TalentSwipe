import type { ReactNode } from "react";

// The card frame both decks share: header (title + score) and a scrollable body.
export function FeedCardShell({ header, children }: { header: ReactNode; children: ReactNode }) {
  return (
    <article className="flex h-full flex-col gap-4 overflow-hidden rounded-3xl bg-white p-5 shadow-lg ring-1 ring-slate-200">
      <header className="flex items-start justify-between gap-3">{header}</header>
      <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto">{children}</div>
    </article>
  );
}
