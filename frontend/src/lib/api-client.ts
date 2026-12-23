// Shared axios instance for every module. Auth lives in httpOnly cookies set by the backend,
// so requests only need `withCredentials`; no token is ever touched in JS.
import axios, { type AxiosError, type InternalAxiosRequestConfig } from "axios";

export const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000";

// One problem with one field of a 422 (the backend's zod issues), e.g. path ["skills", 0, "name"].
export interface FieldIssue {
  path: (string | number)[];
  message: string;
}

// Every failed request rejects with this, so callers check `err.status` and never see axios internals.
export class ApiError extends Error {
  readonly status: number;
  readonly details: FieldIssue[];
  constructor(status: number, message: string, details: FieldIssue[] = []) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.details = details;
  }
}

export const http = axios.create({ baseURL: API_URL, withCredentials: true });

// Called when the refresh token is gone too. The auth module plugs in "clear the session",
// so this file doesn't depend on any module.
let onSessionExpired: () => void = () => {};
export function setSessionExpiredHandler(handler: () => void) {
  onSessionExpired = handler;
}

// One refresh at a time: if 5 requests hit an expired token together, they share one refresh call.
// Plain axios (not `http`) so a failing refresh never goes through the interceptor below.
let refreshing: Promise<boolean> | null = null;
function refreshSession() {
  refreshing ??= axios
    .post(`${API_URL}/api/auth/refresh-token`, null, { withCredentials: true })
    .then(
      () => true,
      () => false,
    )
    .finally(() => {
      refreshing = null;
    });
  return refreshing;
}

type RetryableConfig = InternalAxiosRequestConfig & { _retried?: boolean };

http.interceptors.response.use(undefined, async (err: AxiosError<{ error?: string; details?: FieldIssue[] }>) => {
  const res = err.response;
  if (!res) throw new ApiError(0, "Can't reach the server. Check your connection and try again.");

  const message = res.data?.error ?? res.statusText;
  const config = err.config as RetryableConfig | undefined;

  // The backend says TOKEN_EXPIRED when the 15-minute access token lapsed but a refresh token
  // exists: refresh once, then replay the original request.
  if (res.status === 401 && message === "TOKEN_EXPIRED" && config && !config._retried) {
    config._retried = true;
    if (await refreshSession()) return http(config);
    onSessionExpired();
  }

  throw new ApiError(res.status, message, res.data?.details);
});
