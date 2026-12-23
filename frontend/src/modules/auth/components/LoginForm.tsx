"use client";

import Link from "next/link";
import { useLoginMutation } from "../api/auth.api";
import { useAuthForm } from "../hooks/useAuthForm";
import { loginSchema } from "../schema/auth.schema";
import { AuthView, FormError } from "./AuthView";
import { FormField } from "@/components/ui/FormField";
import { SubmitButton } from "@/components/ui/SubmitButton";
import { paths } from "@/utils/path";

// After a successful login the session becomes "authenticated" and <GuestOnly> redirects.
export function LoginForm() {
  const login = useLoginMutation();
  const { form, serverError, submit } = useAuthForm(loginSchema, { email: "", password: "" });
  const {
    register,
    formState: { errors },
  } = form;

  return (
    <AuthView
      title="Welcome back"
      subtitle="Log in to keep swiping."
      footer={
        <>
          New to TalentSwipe?{" "}
          <Link href={paths.auth.register.getHref()} className="font-semibold text-violet-700 hover:underline">
            Create an account
          </Link>
        </>
      }
    >
      <form noValidate onSubmit={submit((values) => login.mutateAsync(values))} className="space-y-5">
        <FormError message={serverError} />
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
          autoComplete="current-password"
          error={errors.password?.message}
          {...register("password")}
        />
        <SubmitButton pending={login.isPending} pendingText="Logging in…">
          Log in
        </SubmitButton>
      </form>
    </AuthView>
  );
}
