"use client";

import { FormProvider, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { FormField, SelectField, TextAreaField } from "@/components/ui/FormField";
import { FullPageSpinner } from "@/components/ui/FullPageSpinner";
import { SubmitButton } from "@/components/ui/SubmitButton";
import { ApiError } from "@/lib/api-client";
import { useResumeDraft } from "@/modules/resume/api/resume.api";
import type { ResumeDraft } from "@/modules/resume/types";
import { useConfirmProfile } from "../api/candidate.api";
import { EXPERIENCE_LEVEL_LABELS } from "../constant/profileOptions";
import { reviewSchema, type ReviewValues } from "../schema/review.schema";
import type { CandidateProfile } from "../types";
import { draftToValues, toConfirmInput } from "../utils/reviewValues";
import { ItemListFields, type ItemField } from "./ItemListFields";
import { SkillChips } from "./SkillChips";

const numberOrNull = (v: unknown) => (v === "" || v === null ? null : Number(v));
const dateHint = "Leave the end date empty if it's ongoing.";

const EXPERIENCE_FIELDS: ItemField[] = [
  { key: "title", label: "Job title" },
  { key: "company", label: "Company" },
  { key: "startDate", label: "Start", type: "month" },
  { key: "endDate", label: "End", type: "month", hint: dateHint },
  { key: "location", label: "Location" },
  { key: "description", label: "What you did", type: "textarea" },
];
const EDUCATION_FIELDS: ItemField[] = [
  { key: "institution", label: "School" },
  { key: "degree", label: "Degree" },
  { key: "fieldOfStudy", label: "Field of study" },
  { key: "grade", label: "Grade" },
  { key: "startDate", label: "Start", type: "month" },
  { key: "endDate", label: "End", type: "month", hint: dateHint },
];

// Loads what the AI read from the resume, then shows it as an editable form.
export function ReviewForm(props: { resumeId: string; profile: CandidateProfile; onConfirmed: () => void }) {
  const draft = useResumeDraft(props.resumeId);
  if (draft.error)
    return (
      <p role="alert" className="text-rose-600">
        {draft.error instanceof ApiError ? draft.error.message : "Couldn't load what we read from your resume."}
      </p>
    );
  if (!draft.data) return <FullPageSpinner />;
  return <DraftForm {...props} draft={draft.data} />;
}

function DraftForm({
  resumeId,
  profile,
  draft,
  onConfirmed,
}: {
  resumeId: string;
  profile: CandidateProfile;
  draft: ResumeDraft;
  onConfirmed: () => void;
}) {
  const confirm = useConfirmProfile();
  const form = useForm<ReviewValues>({
    resolver: zodResolver(reviewSchema),
    defaultValues: draftToValues(draft, profile),
    mode: "onTouched",
  });
  const { register, formState, control } = form;
  const experiences = useWatch({ control, name: "experiences" });
  const educations = useWatch({ control, name: "educations" });

  const onSubmit = form.handleSubmit((values) =>
    confirm.mutate(toConfirmInput(values, draft, resumeId), { onSuccess: onConfirmed }),
  );

  return (
    <FormProvider {...form}>
      <form onSubmit={onSubmit} noValidate className="flex flex-col gap-6">
        <p className="rounded-lg bg-violet-50 p-3 text-sm text-violet-900">
          Our AI filled this in from your resume. Check it, fix anything it got wrong, then confirm.
        </p>

        <section className="flex flex-col gap-4">
          <FormField
            label="Headline"
            placeholder="e.g. Backend engineer, Node.js & Postgres"
            error={formState.errors.headline?.message}
            {...register("headline")}
          />
          <TextAreaField label="Summary" error={formState.errors.summary?.message} {...register("summary")} />
          <div className="grid gap-4 sm:grid-cols-3">
            <FormField label="Location" error={formState.errors.location?.message} {...register("location")} />
            <FormField
              label="Years of experience"
              type="number"
              inputMode="decimal"
              min={0}
              max={60}
              step={0.5}
              error={formState.errors.yearsOfExperience?.message}
              {...register("yearsOfExperience", { setValueAs: numberOrNull })}
            />
            <SelectField label="Level" {...register("experienceLevel")}>
              <option value="">Not sure</option>
              {Object.entries(EXPERIENCE_LEVEL_LABELS).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </SelectField>
          </div>
        </section>

        <SkillChips />

        <ItemListFields
          name="experiences"
          title="Work experience"
          itemTitle={(i) => experiences[i]?.title || "New role"}
          fields={EXPERIENCE_FIELDS}
          empty={{ company: "", title: "", location: "", startDate: "", endDate: "", description: "" }}
          addLabel="Add a role"
        />
        <ItemListFields
          name="educations"
          title="Education"
          itemTitle={(i) => educations[i]?.institution || "New school"}
          fields={EDUCATION_FIELDS}
          empty={{ institution: "", degree: "", fieldOfStudy: "", startDate: "", endDate: "", grade: "" }}
          addLabel="Add education"
        />

        {confirm.error && (
          <p role="alert" className="text-sm text-rose-600">
            {confirm.error instanceof ApiError ? confirm.error.message : "Couldn't save. Please try again."}
          </p>
        )}
        {/* sticky on phones, so Confirm is always one tap away on a long form */}
        <div className="sticky bottom-20 rounded-xl bg-slate-50/90 py-2 backdrop-blur md:bottom-0">
          <SubmitButton pending={confirm.isPending} pendingText="Saving your profile…">
            Confirm profile
          </SubmitButton>
        </div>
      </form>
    </FormProvider>
  );
}
