import Link from "next/link";
import { GuestOnly } from "@/modules/auth/components/Guards";
import { TicketPair } from "@/modules/auth/components/TicketPair";
import { paths } from "@/utils/path";

// Shared by /login and /register. The (auth) folder groups them without adding to the URL.
// Mobile: just the form. Desktop: brand panel on the left, form on the right.
export default function AuthLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="flex min-h-screen flex-1">
      <aside className="hidden flex-1 flex-col justify-between bg-linear-to-br from-violet-700 via-violet-600 to-fuchsia-600 p-10 text-white lg:flex">
        <Logo light />
        <TicketPair />
        <div>
          <p className="text-3xl font-bold leading-tight">Discover talent. Swipe. Connect.</p>
          <p className="mt-3 max-w-md text-violet-100">
            AI matches candidates and jobs. When both sides swipe right, it&apos;s a match and
            the conversation starts.
          </p>
        </div>
      </aside>

      <main className="flex flex-1 flex-col px-5 py-8 sm:px-10">
        <div className="lg:hidden">
          <Logo />
        </div>
        <div className="flex flex-1 items-center justify-center py-10">
          <GuestOnly>{children}</GuestOnly>
        </div>
      </main>
    </div>
  );
}

function Logo({ light = false }: { light?: boolean }) {
  return (
    <Link
      href={paths.landing.getHref()}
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
