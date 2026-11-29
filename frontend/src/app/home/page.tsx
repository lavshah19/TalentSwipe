"use client";

import { RequireAuth } from "@/modules/auth/components/Guards";
import { LogoutButton } from "@/modules/auth/components/LogoutButton";
import { useSession } from "@/modules/auth/api/auth.api";

const ROLE_LABELS = {
  JOB_SEEKER: "Job seeker",
  RECRUITER: "Recruiter",
  ADMIN: "Admin",
} as const;

// ponytail: placeholder until the role homes (job feed, recruiter dashboard) exist (F01b).
export default function HomePage() {
  return (
    <RequireAuth>
      <SignedIn />
    </RequireAuth>
  );
}

function SignedIn() {
  const user = useSession().user!; // RequireAuth only renders this once there's a user

  return (
    <main className="flex flex-1 items-center justify-center p-5">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <p className="text-sm text-slate-500">Signed in as</p>
        <h1 className="mt-1 text-2xl font-bold text-slate-900">{user.fullName ?? user.email}</h1>
        <p className="text-slate-600">{user.email}</p>
        <span className="mt-3 inline-block rounded-full bg-violet-100 px-3 py-1 text-sm font-semibold text-violet-700">
          {ROLE_LABELS[user.role.name]}
        </span>
        <LogoutButton className="mt-6 w-full" />
      </div>
    </main>
  );
}
