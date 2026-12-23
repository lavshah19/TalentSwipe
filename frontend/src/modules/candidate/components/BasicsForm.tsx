"use client";

import { useForm } from "react-hook-form";
import { FormField, SelectField } from "@/components/ui/FormField";
import { SubmitButton } from "@/components/ui/SubmitButton";
import { ApiError } from "@/lib/api-client";
import { useUpdateProfileBasics } from "../api/candidate.api";
import { WORK_MODE_LABELS } from "../constant/profileOptions";
import type { CandidateProfile, WorkMode } from "../types";

interface BasicsValues {
  location: string;
  preferredWorkMode: WorkMode | "";
  openToWork: boolean;
}

// Where and how the candidate wants to work. Onboarding step 1, and "Preferences" on /profile.
export function BasicsForm({
  profile,
  submitLabel,
  onSaved,
}: {
  profile: CandidateProfile;
  submitLabel: string;
  onSaved?: () => void;
}) {
  const update = useUpdateProfileBasics();
  const form = useForm<BasicsValues>({
    defaultValues: {
      location: profile.location ?? "",
      preferredWorkMode: profile.preferredWorkMode ?? "",
      openToWork: profile.openToWork,
    },
  });

  const onSubmit = form.handleSubmit((v) =>
    update.mutate(
      { location: v.location.trim() || null, preferredWorkMode: v.preferredWorkMode || null, openToWork: v.openToWork },
      {
        onSuccess: () => {
          form.reset(v); // the saved values are the new baseline
          onSaved?.();
        },
      },
    ),
  );

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
      <FormField
        label="Where are you based?"
        placeholder="e.g. Berlin, Germany"
        maxLength={200}
        autoComplete="address-level2"
        {...form.register("location")}
      />
      <SelectField label="Preferred way of working" {...form.register("preferredWorkMode")}>
        <option value="">No preference</option>
        {Object.entries(WORK_MODE_LABELS).map(([value, label]) => (
          <option key={value} value={value}>
            {label}
          </option>
        ))}
      </SelectField>
      <label className="flex min-h-11 items-center gap-3 text-slate-700">
        <input type="checkbox" className="size-5 accent-violet-600" {...form.register("openToWork")} />
        I&apos;m open to work: show my profile to recruiters
      </label>
      {update.error && (
        <p role="alert" className="text-sm text-rose-600">
          {update.error instanceof ApiError ? update.error.message : "Couldn't save. Please try again."}
        </p>
      )}
      {update.isSuccess && !form.formState.isDirty && !onSaved && (
        <p role="status" className="text-sm text-emerald-700">
          Saved.
        </p>
      )}
      <SubmitButton pending={update.isPending} pendingText="Saving…">
        {submitLabel}
      </SubmitButton>
    </form>
  );
}
