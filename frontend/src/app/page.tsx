import Link from "next/link";
import { paths } from "@/utils/path";

export default function LandingPage() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-8 px-5 py-16 text-center">
      <div>
        <h1 className="text-4xl font-bold tracking-tight text-slate-900 sm:text-5xl">TalentSwipe</h1>
        <p className="mt-3 text-lg text-slate-600">Discover talent. Swipe. Connect.</p>
      </div>
      <div className="flex w-full max-w-xs flex-col gap-3 sm:max-w-none sm:flex-row sm:justify-center">
        <Link
          href={paths.auth.register.getHref()}
          className="inline-flex h-11 items-center justify-center rounded-lg bg-violet-600 px-6 font-semibold text-white hover:bg-violet-700"
        >
          Get started
        </Link>
        <Link
          href={paths.auth.login.getHref()}
          className="inline-flex h-11 items-center justify-center rounded-lg border border-slate-300 bg-white px-6 font-semibold text-slate-700 hover:bg-slate-100"
        >
          Log in
        </Link>
      </div>
    </main>
  );
}
