import type { ReactNode } from "react";

// A centered message for pages with nothing to show yet (or not built yet).
export function EmptyState({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-2 px-6 py-16 text-center">
      <h1 className="text-xl font-bold text-slate-900">{title}</h1>
      {children && <div className="max-w-md text-slate-600">{children}</div>}
    </div>
  );
}
