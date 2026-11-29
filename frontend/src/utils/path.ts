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

// Signed-in users get bounced away from these to the home page (proxy.ts + <GuestOnly>).
export const GUEST_PATHS: readonly string[] = [paths.auth.login.path, paths.auth.register.path];
// Open to everyone. Anything not listed here or in GUEST_PATHS needs a session.
export const PUBLIC_PATHS: readonly string[] = [paths.landing.path];
