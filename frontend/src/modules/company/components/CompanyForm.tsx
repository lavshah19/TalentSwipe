"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { optionsOf } from "@/constant/enums";
import { FormField, SelectField, TextAreaField } from "@/components/ui/FormField";
import { SubmitButton } from "@/components/ui/SubmitButton";
import { applyServerErrors } from "@/lib/formErrors";
import { useCreateCompany, useUpdateCompany, type CompanyInput } from "../api/company.api";
import { COMPANY_SIZE_LABELS } from "../constant/companyOptions";
import { companySchema, type CompanyValues } from "../schema/company.schema";
import type { Company } from "../types";

// Empty inputs → null (the API clears the field).
const toInput = (v: CompanyValues): CompanyInput => ({
  name: v.name.trim(),
  description: v.description.trim() || null,
  website: v.website.trim() || null,
  industry: v.industry.trim() || null,
  location: v.location.trim() || null,
  size: v.size || null,
});

// Create the company (setup) or edit it (company page, admins only).
export function CompanyForm({ company }: { company?: Company }) {
  const create = useCreateCompany();
  const update = useUpdateCompany();
  const [topError, setTopError] = useState<string | null>(null);
  const form = useForm<CompanyValues>({
    resolver: zodResolver(companySchema),
    mode: "onTouched",
    defaultValues: {
      name: company?.name ?? "",
      description: company?.description ?? "",
      website: company?.website ?? "",
      industry: company?.industry ?? "",
      size: company?.size ?? "",
      location: company?.location ?? "",
    },
  });
  const { register, formState } = form;
  const mutation = company ? update : create;

  const onSubmit = form.handleSubmit((values) => {
    setTopError(null);
    mutation.mutate(toInput(values), {
      onSuccess: () => form.reset(values),
      onError: (err) => setTopError(applyServerErrors(err, form.setError)),
    });
  });

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
      <FormField label="Company name" autoComplete="organization" error={formState.errors.name?.message} {...register("name")} />
      <TextAreaField
        label="About the company"
        hint="What you do and what it's like to work there. Candidates see this."
        error={formState.errors.description?.message}
        {...register("description")}
      />
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField
          label="Website"
          type="url"
          inputMode="url"
          placeholder="https://example.com"
          error={formState.errors.website?.message}
          {...register("website")}
        />
        <FormField label="Industry" placeholder="e.g. Fintech" error={formState.errors.industry?.message} {...register("industry")} />
        <SelectField label="Size" error={formState.errors.size?.message} {...register("size")}>
          <option value="">Choose…</option>
          {optionsOf(COMPANY_SIZE_LABELS).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </SelectField>
        <FormField label="Location" placeholder="e.g. Berlin, Germany" error={formState.errors.location?.message} {...register("location")} />
      </div>
      {topError && (
        <p role="alert" className="text-sm text-rose-600">
          {topError}
        </p>
      )}
      {company && update.isSuccess && !formState.isDirty && (
        <p role="status" className="text-sm text-emerald-700">
          Saved.
        </p>
      )}
      <SubmitButton pending={mutation.isPending} pendingText="Saving…">
        {company ? "Save changes" : "Create company"}
      </SubmitButton>
    </form>
  );
}
