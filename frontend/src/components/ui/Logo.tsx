import Link from "next/link";
import { paths } from "@/utils/path";

export function Logo({ light = false, href = paths.landing.getHref() }: { light?: boolean; href?: string }) {
  return (
    <Link
      href={href}
      className={`inline-flex items-center gap-2 text-lg font-bold ${light ? "text-white" : "text-slate-900"}`}
    >
      <span
        className={`flex size-8 items-center justify-center rounded-lg ${light ? "bg-white/20" : "bg-violet-600 text-white"}`}
      >
        TS
      </span>
      TalentSwipe
    </Link>
  );
}
