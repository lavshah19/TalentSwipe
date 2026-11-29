// Mirrors the backend's AuthUser (backend/src/modules/auth/types/index.ts).
export type SignupRole = "JOB_SEEKER" | "RECRUITER";
export type RoleName = SignupRole | "ADMIN";

export interface AuthUser {
  id: string;
  email: string;
  fullName: string | null;
  phone: string | null;
  role: { name: RoleName; permissions: Record<string, string[]> };
}

// "loading" until GET /auth/me answers once on page load.
export type AuthStatus = "loading" | "authenticated" | "unauthenticated";

// Every successful backend response: { success, message?, data }.
export interface ApiSuccess<T> {
  success: true;
  message?: string;
  data: T;
}
