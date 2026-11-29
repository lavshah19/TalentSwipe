"use client";

import { useLogoutMutation } from "../api/auth.api";

// Clears the session; <RequireAuth> then sends the user to /login.
export function LogoutButton({ className }: { className?: string }) {
  const logout = useLogoutMutation();

  return (
    <button
      type="button"
      onClick={() => logout.mutate()}
      disabled={logout.isPending}
      className={`inline-flex h-11 items-center justify-center rounded-lg border border-slate-300 bg-white px-4 font-semibold text-slate-700 transition hover:bg-slate-100 focus-visible:ring-4 focus-visible:ring-violet-200 focus-visible:outline-none disabled:opacity-60 ${className ?? ""}`}
    >
      {logout.isPending ? "Logging out…" : "Log out"}
    </button>
  );
}
