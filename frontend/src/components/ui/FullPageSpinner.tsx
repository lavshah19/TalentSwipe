export function FullPageSpinner() {
  return (
    <div role="status" className="flex min-h-[50vh] flex-1 items-center justify-center">
      <span className="size-8 animate-spin rounded-full border-4 border-violet-200 border-t-violet-600" />
      <span className="sr-only">Loading…</span>
    </div>
  );
}
