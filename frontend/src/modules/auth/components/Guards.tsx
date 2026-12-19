"use client";

import { useEffect, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "../api/auth.api";
import type { RoleName } from "../types";
import { loginWithNext, paths, safeNext } from "@/utils/path";

// ponytail: everyone lands on /home for now; per-role homes arrive with F01b.
const HOME_PATH = paths.app.home.getHref();

// Only for signed-in users (optionally only some roles). Everyone else goes to /login.
// proxy.ts already redirects visitors with no session cookie; this catches expired/revoked ones.
// Use it inside a page, not a layout: in a layout it would hold back the page segment below it
// until /auth/me answers, which Next.js reports as a dropped segment. (Revisit in F01b.)
export function RequireAuth({ children, roles }: { children: ReactNode; roles?: RoleName[] }) {
  const { user, status, error, retry } = useSession();
  const router = useRouter();
  const wrongRole = !!user && !!roles && !roles.includes(user.role.name);

  useEffect(() => {
    if (status === "unauthenticated") {
      router.replace(loginWithNext(location.pathname + location.search));
    }
    else if (wrongRole) router.replace(HOME_PATH);
  }, [status, wrongRole, router]);

  if (status === "authenticated" && !wrongRole) return children;
  if (error) return <ServerUnreachable onRetry={() => void retry()} />;
  return <FullPageSpinner />;
}

// Only for signed-out users (login, register). Signed-in users go home.
// proxy.ts handles a fresh page load; this handles logging in on the page itself.
// The form renders right away instead of waiting for /auth/me: the page shows instantly, and
// Next.js can render (and validate) the page segment below this layout. It's only hidden once
// we know the user is already signed in, while the redirect happens.
export function GuestOnly({ children }: { children: ReactNode }) {
  const { status } = useSession();
  const router = useRouter();

  useEffect(() => {
    // Read ?next= from location, not useSearchParams(): that would need a <Suspense> around the
    // whole auth layout. This only runs in the browser, inside an effect.
    if (status === "authenticated") {
      router.replace(safeNext(new URLSearchParams(location.search).get("next")));
    }
  }, [status, router]);

  return (
    <>
      {status === "authenticated" && <FullPageSpinner />}
      <div hidden={status === "authenticated"} className="flex w-full justify-center">
        {children}
      </div>
    </>
  );
}

function FullPageSpinner() {
  return (
    <div role="status" className="flex min-h-[50vh] flex-1 items-center justify-center">
      <span className="size-8 animate-spin rounded-full border-4 border-violet-200 border-t-violet-600" />
      <span className="sr-only">Loading…</span>
    </div>
  );
}

function ServerUnreachable({ onRetry }: { onRetry: () => void }) {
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
