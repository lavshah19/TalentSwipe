// Same limits the API enforces (backend resume/constant/resumeLimits.ts); checked here first so
// a wrong file fails instantly instead of after the upload.
export const RESUME_MAX_BYTES = 5 * 1024 * 1024;
export const RESUME_ACCEPT = "application/pdf,.pdf";
// how often to re-check a resume that's still being read, when the live socket push is missing
export const RESUME_POLL_MS = 5000;
