// Every app URL in one place. Use getHref() for links/redirects; it will take params once
// dynamic routes exist (e.g. jobs.detail.getHref(id)).
export const paths = {
  landing: {
    path: "/",
    label: "TalentSwipe",
    getHref: () => "/",
  },
  app: {
    // Not a real page: sends each user on to their role's home (see app/home/page.tsx).
    home: {
      path: "/home",
      label: "Home",
      getHref: () => "/home",
    },
  },
  candidate: {
    onboarding: { path: "/onboarding", label: "Get started", getHref: () => "/onboarding" },
    jobs: { path: "/jobs", label: "Jobs", getHref: () => "/jobs" },
    matches: { path: "/matches", label: "Matches", getHref: () => "/matches" },
    profile: { path: "/profile", label: "Profile", getHref: () => "/profile" },
  },
  recruiter: {
    jobs: {
      path: "/recruiter/jobs",
      label: "Jobs",
      getHref: (status?: string) => (status ? `/recruiter/jobs?status=${status}` : "/recruiter/jobs"),
    },
    newJob: { path: "/recruiter/jobs/new", label: "New job", getHref: () => "/recruiter/jobs/new" },
    discover: {
      path: "/recruiter/jobs/[id]/discover",
      label: "Find candidates",
      getHref: (id: string) => `/recruiter/jobs/${id}/discover`,
    },
    editJob: { path: "/recruiter/jobs/[id]/edit", label: "Edit job", getHref: (id: string) => `/recruiter/jobs/${id}/edit` },
    matches: { path: "/recruiter/matches", label: "Matches", getHref: () => "/recruiter/matches" },
    company: { path: "/recruiter/company", label: "Company", getHref: () => "/recruiter/company" },
    companySetup: {
      path: "/recruiter/company/setup",
      label: "Set up your company",
      getHref: () => "/recruiter/company/setup",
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
