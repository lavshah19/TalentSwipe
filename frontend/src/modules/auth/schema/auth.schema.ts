import { z } from "zod";
import type { SignupRole } from "../types";

// Same rules as backend/src/modules/auth/validator/auth.validator.ts, so the browser catches
// mistakes before a request is sent. The backend still validates everything.
export const SIGNUP_ROLES = ["JOB_SEEKER", "RECRUITER"] as const satisfies readonly SignupRole[];

const email = z.string().trim().min(1, "Email is required").pipe(z.email("Enter a valid email"));
const password = z.string().min(8, "Password must be at least 8 characters");

export const loginSchema = z.object({ email, password });

export const registerSchema = z.object({
  fullName: z
    .string()
    .trim()
    .min(2, "Enter your full name")
    .max(100, "Name is too long"),
  email,
  password,
  role: z.enum(SIGNUP_ROLES, "Choose how you'll use TalentSwipe"),
});

export type LoginInput = z.infer<typeof loginSchema>;
export type RegisterInput = z.infer<typeof registerSchema>;
