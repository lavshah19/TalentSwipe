import { NextResponse, type NextRequest } from "next/server";
import { GUEST_PATHS, PUBLIC_PATHS, loginWithNext, safeNext } from "@/utils/path";

// Optimistic redirects before a page renders, so nobody sees a flash of the wrong page.
// It only checks that a session cookie exists; it can't verify it (the JWT secret lives in the
// backend). The real check is still /auth/me in <RequireAuth>: a revoked session fails the refresh,
// the backend clears both cookies, and the user lands on /login without a redirect loop.
//
// ponytail: works because the backend sets host-only cookies on the same host (localhost in dev).
// In prod the frontend and API must share a site and the cookies need `Domain=.yourdomain.com`,
// or this proxy never sees them (T05/T-deploy).
export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  // refreshToken lives 7 days, accessToken 15 minutes: either one means "probably signed in"
  const hasSession =
    request.cookies.has("refreshToken") || request.cookies.has("accessToken");

  if (GUEST_PATHS.includes(pathname)) {
    const next = safeNext(request.nextUrl.searchParams.get("next"));
    return hasSession ? redirect(request, next) : NextResponse.next();
  }
  if (!hasSession && !PUBLIC_PATHS.includes(pathname)) {
    return redirect(request, loginWithNext(pathname + request.nextUrl.search));
  }
  return NextResponse.next();
}

const redirect = (request: NextRequest, to: string) =>
  NextResponse.redirect(new URL(to, request.url));

export const config = {
  // skip Next.js internals and static files (anything with a file extension)
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.[\\w]+$).*)"],
};
