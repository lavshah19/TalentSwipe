// Every app URL in one place. Use getHref() for links/redirects; it will take params once
// dynamic routes exist (e.g. jobs.detail.getHref(id)).
export const paths = {
  landing: {
    path: "/",
    label: "TalentSwipe",
    getHref: () => "/",
  },
  app: {
    home: {
      path: "/home",
      label: "Home",
      getHref: () => "/home",
    },
  },
  auth: {
    login: {
      path: "/login",
      label: "Log in",
      getHref: () => "/login",
    },
    register: {
      path: "/register",
      label: "Sign up",
      getHref: () => "/register",
    },
  },
} as const;

// Where to go after login: the ?next= page the user was sent away from, if it's one of ours.
// Only same-site paths ("/x", not "//evil.com" or "https://..."), so it can't be an open redirect.
export function safeNext(next: string | null | undefined): string {
  // "/\\evil.com" counts too: browsers read a backslash as "/"
  return next && /^\/(?![/\\])/.test(next) ? next : paths.app.home.getHref();
}

export const loginWithNext = (next: string) =>
  `${paths.auth.login.getHref()}?next=${encodeURIComponent(next)}`;

// Signed-in users get bounced away from these to the home page (proxy.ts + <GuestOnly>).
export const GUEST_PATHS: readonly string[] = [paths.auth.login.path, paths.auth.register.path];
// Open to everyone. Anything not listed here or in GUEST_PATHS needs a session.
export const PUBLIC_PATHS: readonly string[] = [paths.landing.path];
