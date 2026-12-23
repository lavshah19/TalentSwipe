"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { FormProvider, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { EXPERIENCE_LEVEL_LABELS, WORK_MODE_LABELS, optionsOf } from "@/constant/enums";
import { FormField, SelectField, TextAreaField } from "@/components/ui/FormField";
import { SubmitButton } from "@/components/ui/SubmitButton";
import { applyServerErrors } from "@/lib/formErrors";
import { paths } from "@/utils/path";
import { useCreateJob, useJobAction, useUpdateJob } from "../api/job.api";
import { EMPLOYMENT_TYPE_LABELS } from "../constant/jobOptions";
import { hasRequiredSkill, jobSchema, type JobValues } from "../schema/job.schema";
import type { Job } from "../types";
import { changedOnly, jobToValues, toJobInput } from "../utils/jobValues";
import { JobSkillPicker } from "./JobSkillPicker";

const numberOrNull = (v: unknown) => (v === "" || v === null ? null : Number(v));

function Options({ labels }: { labels: Record<string, string> }) {
  return (
    <>
      <option value="">Choose…</option>
      {optionsOf(labels).map(([value, label]) => (
        <option key={value} value={value}>
          {label}
        </option>
      ))}
    </>
  );
}

// New job (save as draft, or publish straight away) and edit job. Drafts can be published from
// here too; open/paused jobs change status from the jobs list.
export function JobForm({ job }: { job?: Job }) {
  const router = useRouter();
  const create = useCreateJob();
  const update = useUpdateJob();
  const act = useJobAction();
  const [topError, setTopError] = useState<string | null>(null);
  const form = useForm<JobValues>({ resolver: zodResolver(jobSchema), defaultValues: jobToValues(job), mode: "onTouched" });
  // read during render: react-hook-form only tracks the formState fields a component reads
  const { register, formState } = form;
  const { isDirty, dirtyFields } = formState;
  const canPublish = !job || job.status === "DRAFT";
  const pending = create.isPending || update.isPending || act.isPending;

  const save = (publish: boolean) =>
    form.handleSubmit(async (values) => {
      setTopError(null);
      if (publish && !hasRequiredSkill(values)) {
        form.setError("skills", { message: "Mark at least one skill as required to publish." }, { shouldFocus: true });
        return;
      }
      try {
        const input = toJobInput(values);
        let saved = job
          ? isDirty
            ? await update.mutateAsync({ id: job.id, input: changedOnly(input, dirtyFields) })
            : job
          : await create.mutateAsync(input);
        if (publish) saved = await act.mutateAsync({ id: saved.id, action: "publish" });
        // Next.js keeps this page alive after we leave: empty it, or "New job" reopens with this one
        if (!job) form.reset(jobToValues());
        router.push(paths.recruiter.jobs.getHref(saved.status));
      } catch (err) {
        setTopError(applyServerErrors(err, form.setError));
      }
    });

  return (
    <FormProvider {...form}>
      <form onSubmit={save(false)} noValidate className="flex flex-col gap-6">
        <section className="flex flex-col gap-4">
          <FormField label="Job title" placeholder="e.g. Senior Backend Engineer" error={formState.errors.title?.message} {...register("title")} />
          <TextAreaField
            label="Description"
            rows={8}
            hint="The role, the team, what the first months look like."
            error={formState.errors.description?.message}
            {...register("description")}
          />
          <div className="grid gap-4 sm:grid-cols-3">
            <SelectField label="Type" error={formState.errors.employmentType?.message} {...register("employmentType")}>
              <Options labels={EMPLOYMENT_TYPE_LABELS} />
            </SelectField>
            <SelectField label="Work mode" error={formState.errors.workMode?.message} {...register("workMode")}>
              <Options labels={WORK_MODE_LABELS} />
            </SelectField>
            <SelectField label="Level" error={formState.errors.experienceLevel?.message} {...register("experienceLevel")}>
              <Options labels={EXPERIENCE_LEVEL_LABELS} />
            </SelectField>
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            <FormField label="Location" placeholder="e.g. Berlin" error={formState.errors.location?.message} {...register("location")} />
            <FormField
              label="Min. years of experience"
              type="number"
              inputMode="decimal"
              min={0}
              max={50}
              step={0.5}
              error={formState.errors.minYears?.message}
              {...register("minYears", { setValueAs: numberOrNull })}
            />
            <FormField
              label="Openings"
              type="number"
              inputMode="numeric"
              min={1}
              max={1000}
              error={formState.errors.openings?.message}
              {...register("openings", { setValueAs: numberOrNull })}
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            <FormField
              label="Salary from (per year)"
              type="number"
              inputMode="numeric"
              min={0}
              error={formState.errors.salaryMin?.message}
              {...register("salaryMin", { setValueAs: numberOrNull })}
            />
            <FormField
              label="Salary to (per year)"
              type="number"
              inputMode="numeric"
              min={0}
              error={formState.errors.salaryMax?.message}
              {...register("salaryMax", { setValueAs: numberOrNull })}
            />
            <FormField
              label="Currency"
              placeholder="USD"
              maxLength={3}
              autoCapitalize="characters"
              error={formState.errors.currency?.message}
              {...register("currency")}
            />
          </div>
        </section>

        <JobSkillPicker />

        {topError && (
          <p role="alert" className="text-sm text-rose-600">
            {topError}
          </p>
        )}
        <div className="sticky bottom-20 flex gap-2 rounded-xl bg-slate-50/90 py-2 backdrop-blur md:bottom-0">
          <SubmitButton
            pending={pending && !act.isPending}
            pendingText="Saving…"
            disabled={pending}
            className={canPublish ? "border border-slate-300 !bg-white !text-slate-700 hover:!bg-slate-50" : ""}
          >
            {job && job.status !== "DRAFT" ? "Save changes" : "Save as draft"}
          </SubmitButton>
          {canPublish && (
            <SubmitButton type="button" onClick={() => void save(true)()} pending={act.isPending} pendingText="Publishing…" disabled={pending}>
              {job ? "Save and publish" : "Publish job"}
            </SubmitButton>
          )}
        </div>
      </form>
    </FormProvider>
  );
}
