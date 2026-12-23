"use client";

import { useEffect } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ApiError, http, setSessionExpiredHandler } from "@/lib/api-client";
import { disconnectSocket } from "@/lib/socket";
import type { LoginInput, RegisterInput } from "../schema/auth.schema";
import type { ApiSuccess, AuthStatus, AuthUser } from "../types";

type UserResponse = ApiSuccess<{ user: AuthUser }>;

// Raw requests: one function per backend endpoint.
export const authApi = {
  me: () => http.get<UserResponse>("/api/auth/me").then((r) => r.data.data.user),
  login: (input: LoginInput) =>
    http.post<UserResponse>("/api/auth/login", input).then((r) => r.data.data.user),
  register: (input: RegisterInput) =>
    http.post<UserResponse>("/api/auth/register", input).then((r) => r.data.data.user),
  logout: () => http.post("/api/auth/logout"),
};

export const authKeys = {
  me: ["auth", "me"] as const,
};

// The signed-in user lives in the TanStack Query cache under authKeys.me:
// undefined = still loading, null = signed out, AuthUser = signed in.
// Every component can call this; TanStack Query dedupes it to a single request.
export function useSession() {
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: authKeys.me,
    queryFn: async () => {
      try {
        return await authApi.me();
      } catch (err) {
        // 401 = simply not logged in, which is a normal answer, not an error.
        // 403 INVALID_TOKEN = a bad cookie; the backend has just cleared it, so also signed out.
        if (err instanceof ApiError && (err.status === 401 || err.message === "INVALID_TOKEN")) {
          return null;
        }
        throw err;
      }
    },
    staleTime: Infinity, // after the first answer, login/logout write the cache directly
    retry: false,
  });

  // Refresh token expired or revoked: the API client calls this, and guards redirect to /login.
  useEffect(() => {
    setSessionExpiredHandler(() => queryClient.setQueryData(authKeys.me, null));
  }, [queryClient]);

  const user = query.data ?? null;
  const status: AuthStatus =
    query.data === undefined ? "loading" : user ? "authenticated" : "unauthenticated";

  return { user, status, error: query.error, retry: query.refetch };
}

function useSetSession() {
  const queryClient = useQueryClient();
  return (user: AuthUser | null) => queryClient.setQueryData(authKeys.me, user);
}

export function useLoginMutation() {
  const setSession = useSetSession();
  return useMutation({ mutationFn: authApi.login, onSuccess: setSession });
}

export function useRegisterMutation() {
  const setSession = useSetSession();
  return useMutation({ mutationFn: authApi.register, onSuccess: setSession });
}

export function useLogoutMutation() {
  const queryClient = useQueryClient();
  const setSession = useSetSession();
  return useMutation({
    mutationFn: authApi.logout,
    // log out locally even if the request fails, and drop every other cached query of this user.
    // (Not queryClient.clear(): that would detach useSession from the cache it's watching.)
    onSettled: () => {
      disconnectSocket();
      queryClient.removeQueries({ predicate: (q) => q.queryKey[0] !== authKeys.me[0] });
      setSession(null);
    },
  });
}
