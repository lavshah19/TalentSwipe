// What the candidate sees. Never raw provider errors or stack traces.
export const RESUME_MESSAGES = {
  noText:
    "We couldn't find any text in this PDF. It may be a scanned image: please upload a PDF exported from Word, Google Docs or similar.",
  failed: "We couldn't process your resume right now. Please try uploading it again.",
  readyTitle: "Your resume is ready",
  readyBody: "We've read your resume. Review what we found and confirm it to start matching.",
  failedTitle: "We couldn't read your resume",
} as const;

export const MIN_RESUME_TEXT_CHARS = 100;
