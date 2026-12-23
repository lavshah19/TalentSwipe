export function ServerUnreachable({ onRetry }: { onRetry: () => void }) {
  return (
    <div className="flex min-h-[50vh] flex-1 flex-col items-center justify-center gap-4 p-6 text-center">
      <p className="text-slate-700">We can&apos;t reach TalentSwipe right now.</p>
      <button
        type="button"
        onClick={onRetry}
        className="h-11 rounded-lg bg-violet-600 px-4 font-semibold text-white hover:bg-violet-700"
      >
        Try again
      </button>
    </div>
  );
}
