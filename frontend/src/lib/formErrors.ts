import type { FieldValues, Path, UseFormSetError } from "react-hook-form";
import { ApiError } from "./api-client";

// Puts a failed request's field problems next to their inputs (422 `details`, whose paths match
// the form's field names) and returns the message for the top of the form, if any is left.
export function applyServerErrors<T extends FieldValues>(err: unknown, setError: UseFormSetError<T>): string {
  if (!(err instanceof ApiError)) return "Something went wrong. Please try again.";
  const fieldIssues = err.details.filter((d) => d.path.length > 0);
  fieldIssues.forEach((d, i) =>
    setError(d.path.join(".") as Path<T>, { message: d.message }, { shouldFocus: i === 0 }),
  );
  return fieldIssues.length > 0 ? "Please fix the highlighted fields." : err.message;
}
