"use client";

import Link from "next/link";
import type { UseFormRegisterReturn } from "react-hook-form";
import { useRegisterMutation } from "../api/auth.api";
import { useAuthForm } from "../hooks/useAuthForm";
import { registerSchema, type RegisterInput } from "../schema/auth.schema";
import type { SignupRole } from "../types";
import { AuthView, FormError } from "./AuthView";
import { FormField } from "@/components/ui/FormField";
import { SubmitButton } from "@/components/ui/SubmitButton";
import { paths } from "@/utils/path";

const ROLE_OPTIONS: { value: SignupRole; title: string; description: string; icon: string }[] = [
  {
    value: "JOB_SEEKER",
    title: "I'm looking for a job",
    description: "Upload your resume and swipe on jobs that fit you.",
    icon: "🧑‍💻",
  },
  {
    value: "RECRUITER",
    title: "I'm hiring",
    description: "Post jobs and swipe on matching candidates.",
    icon: "🏢",
  },
];

export function RegisterForm() {
  const signUp = useRegisterMutation();
  const { form, serverError, submit } = useAuthForm<RegisterInput>(
    registerSchema,
    { fullName: "", email: "", password: "" }, // no default role: the user must choose one
    { 409: "email" }, // "Email is already registered." shows under the email field
  );
  const {
    register,
    formState: { errors },
  } = form;

  return (
    <AuthView
      title="Create your account"
      subtitle="Find your next job or your next hire."
      footer={
        <>
          Already have an account?{" "}
          <Link href={paths.auth.login.getHref()} className="font-semibold text-violet-700 hover:underline">
            Log in
          </Link>
        </>
      }
    >
      <form noValidate onSubmit={submit((values) => signUp.mutateAsync(values))} className="space-y-5">
        <FormError message={serverError} />

        <fieldset aria-describedby={errors.role ? "role-error" : undefined}>
          <legend className="mb-2 text-sm font-medium text-slate-700">I want to use TalentSwipe to…</legend>
          <div className="grid gap-3 sm:grid-cols-2">
            {ROLE_OPTIONS.map((option) => (
              <RoleOption key={option.value} {...option} field={register("role")} />
            ))}
          </div>
          {errors.role && (
            <p id="role-error" className="mt-1.5 text-sm text-rose-600">
              {errors.role.message}
            </p>
          )}
        </fieldset>

        <FormField
          label="Full name"
          autoComplete="name"
          placeholder="Jane Doe"
          error={errors.fullName?.message}
          {...register("fullName")}
        />
        <FormField
          label="Email"
          type="email"
          autoComplete="email"
          inputMode="email"
          placeholder="you@example.com"
          error={errors.email?.message}
          {...register("email")}
        />
        <FormField
          label="Password"
          type="password"
          autoComplete="new-password"
          hint="At least 8 characters."
          error={errors.password?.message}
          {...register("password")}
        />

        <SubmitButton pending={signUp.isPending} pendingText="Creating account…">
          Create account
        </SubmitButton>
      </form>
    </AuthView>
  );
}

// A native radio styled as a card: keyboard (arrow keys) and screen readers work for free.
function RoleOption({
  value,
  title,
  description,
  icon,
  field,
}: (typeof ROLE_OPTIONS)[number] & { field: UseFormRegisterReturn<"role"> }) {
  return (
    <label className="relative flex cursor-pointer flex-col gap-1 rounded-xl border border-slate-300 bg-white p-4 transition hover:border-violet-400 has-checked:border-violet-600 has-checked:bg-violet-50 has-checked:ring-2 has-checked:ring-violet-200 has-focus-visible:ring-4 has-focus-visible:ring-violet-200">
      <input type="radio" value={value} className="sr-only" {...field} />
      <span aria-hidden className="text-2xl">
        {icon}
      </span>
      <span className="font-semibold text-slate-900">{title}</span>
      <span className="text-sm text-slate-600">{description}</span>
    </label>
  );
}
