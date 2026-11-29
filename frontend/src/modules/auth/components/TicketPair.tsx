// Decorative brand panel for the auth layout: a candidate ticket and a job ticket that
// "matched". Pure markup, hidden from screen readers.
export function TicketPair() {
  return (
    <div aria-hidden className="relative mx-auto h-80 w-full max-w-sm select-none">
      <div className="absolute top-4 left-0 w-64 -rotate-6 rounded-2xl bg-white p-5 shadow-xl shadow-violet-950/30">
        <div className="flex items-center gap-3">
          <div className="flex size-11 items-center justify-center rounded-full bg-violet-100 text-lg font-bold text-violet-700">
            AK
          </div>
          <div>
            <p className="font-semibold text-slate-900">Aarav K.</p>
            <p className="text-sm text-slate-500">Frontend Engineer · 4 yrs</p>
          </div>
        </div>
        <div className="mt-4 flex flex-wrap gap-1.5">
          {["React", "TypeScript", "Next.js"].map((skill) => (
            <span key={skill} className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700">
              {skill}
            </span>
          ))}
        </div>
      </div>

      <div className="absolute top-24 right-0 w-64 rotate-6 rounded-2xl bg-white p-5 shadow-xl shadow-violet-950/30">
        <p className="text-xs font-semibold tracking-wide text-violet-600 uppercase">Hiring</p>
        <p className="mt-1 font-semibold text-slate-900">Senior React Developer</p>
        <p className="text-sm text-slate-500">Nimbus Labs · Remote</p>
        <div className="mt-4 flex items-center justify-between">
          <span className="text-sm text-slate-500">Match score</span>
          <span className="rounded-full bg-emerald-100 px-2.5 py-1 text-sm font-bold text-emerald-700">92%</span>
        </div>
      </div>

      <div className="absolute bottom-2 left-1/2 -translate-x-1/2 rounded-full bg-linear-to-r from-fuchsia-500 to-violet-500 px-5 py-2 font-bold text-white shadow-lg">
        It&apos;s a match!
      </div>
    </div>
  );
}
