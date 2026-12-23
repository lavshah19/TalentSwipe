"use client";

import { useEffect, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { FullPageSpinner } from "@/components/ui/FullPageSpinner";
import { ServerUnreachable } from "@/components/ui/ServerUnreachable";
import { useSession } from "../api/auth.api";
import type { RoleName } from "../types";
import { loginWithNext, paths, safeNext } from "@/utils/path";

// Only for signed-in users (optionally only some roles). Signed-out users go to /login, a wrong
// role goes to /home (which forwards to that user's own home).
// proxy.ts already redirects visitors with no session cookie; this catches expired/revoked ones.
//
// Safe in a layout: the page below always renders, just `hidden` until the check passes. Showing
// a spinner *instead of* children would hold back the page segment until /auth/me answers, which
// Next.js reports as a dropped segment. (The API still protects the data: a page that fetches
// early for the wrong user just gets a 403.)
export function RequireAuth({ children, roles }: { children: ReactNode; roles?: RoleName[] }) {
  const { user, status, error, retry } = useSession();
  const router = useRouter();
  const wrongRole = !!user && !!roles && !roles.includes(user.role.name);
  const allowed = status === "authenticated" && !wrongRole;

  useEffect(() => {
    if (status === "unauthenticated") {
      router.replace(loginWithNext(location.pathname + location.search));
    } else if (wrongRole) router.replace(paths.app.home.getHref());
  }, [status, wrongRole, router]);

  if (error) return <ServerUnreachable onRetry={() => void retry()} />;
  return (
    <>
      {!allowed && <FullPageSpinner />}
      <div hidden={!allowed} className="contents">
        {children}
      </div>
    </>
  );
}

// Only for signed-out users (login, register). Signed-in users go to ?next= or home.
// proxy.ts handles a fresh page load; this handles logging in on the page itself.
// Same `hidden` approach as RequireAuth, so the form shows instantly.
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
