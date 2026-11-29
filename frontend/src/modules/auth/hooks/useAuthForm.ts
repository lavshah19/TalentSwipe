"use client";

import { useState } from "react";
import { useForm, type DefaultValues, type FieldValues, type Path } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import type { z } from "zod";
import { ApiError } from "@/lib/api-client";

// What the user sees for each backend status. Anything else shows the backend's own message.
const STATUS_MESSAGES: Record<number, string> = {
  401: "Wrong email or password.",
  422: "Some details are invalid. Check the form and try again.",
  429: "Too many attempts. Wait a minute and try again.",
  500: "Something went wrong on our side. Please try again.",
};

// react-hook-form + zod for one auth form, plus turning API errors into readable messages.
// `fieldErrors` maps a status to the field it belongs to (e.g. 409 → email: "already registered").
export function useAuthForm<TValues extends FieldValues>(
  schema: z.ZodType<TValues, TValues>,
  defaultValues: DefaultValues<TValues>,
  fieldErrors: Partial<Record<number, Path<TValues>>> = {},
) {
  const form = useForm<TValues>({
    resolver: zodResolver(schema),
    defaultValues,
    mode: "onTouched", // validate a field once the user leaves it, not on every keystroke
  });
  const [serverError, setServerError] = useState<string | null>(null);

  function handleServerError(err: unknown) {
    if (!(err instanceof ApiError)) {
      setServerError(STATUS_MESSAGES[500]);
      return;
    }
    const field = fieldErrors[err.status];
    if (field) {
      form.setError(field, { message: err.message }, { shouldFocus: true });
      return;
    }
    setServerError(STATUS_MESSAGES[err.status] ?? err.message);
  }

  // wraps a submit action: clears the old server error, reports a new one
  const submit = (action: (values: TValues) => Promise<unknown>) =>
    form.handleSubmit(async (values) => {
      setServerError(null);
      try {
        await action(values);
      } catch (err) {
        handleServerError(err);
      }
    });

  return { form, serverError, submit };
}
