import { z } from "zod";
import { isValidPhone } from "@/lib/utils";

const email = z
  .string()
  .trim()
  .min(1, "Email is required")
  .max(254, "Email is too long")
  .email("Enter a valid email address");

const newPassword = z
  .string()
  .min(1, "Password is required")
  .min(8, "Password must be at least 8 characters")
  .max(72, "Password must be at most 72 characters");

const name = (label: string) =>
  z
    .string()
    .trim()
    .min(1, `${label} is required`)
    .max(50, `${label} is too long`);

export const loginSchema = z.object({
  email,
  password: z.string().min(1, "Password is required").max(72, "Password is too long"),
});

export const registerSchema = z
  .object({
    firstName: z.string().trim().min(1, "First name is required").max(50, "First name is too long"),
    middleName: z.string().trim().max(50, "Middle name is too long").optional(),
    lastName: z.string().trim().min(1, "Last name is required").max(50, "Last name is too long"),
    email,
    phone: z
      .string()
      .refine(isValidPhone, "Enter a valid mobile number, e.g. +44 7700 900123"),
    password: newPassword,
    confirmPassword: z.string().min(1, "Please confirm your password"),
    marketingConsent: z.boolean().optional(),
    acceptedTerms: z.boolean().refine((v) => v, {
      message: "You must accept the Terms & Conditions and Privacy Policy",
    }),
  })
  .refine((d) => d.password === d.confirmPassword, {
    path: ["confirmPassword"],
    message: "Passwords do not match",
  });

export const forgotPasswordSchema = z.object({ email });

export const resetPasswordSchema = z
  .object({
    password: newPassword,
    confirmPassword: z.string().min(1, "Please confirm your password"),
  })
  .refine((d) => d.password === d.confirmPassword, {
    path: ["confirmPassword"],
    message: "Passwords do not match",
  });

export type LoginFormValues = z.infer<typeof loginSchema>;
export type RegisterFormValues = z.infer<typeof registerSchema>;
export type ForgotPasswordFormValues = z.infer<typeof forgotPasswordSchema>;
export type ResetPasswordFormValues = z.infer<typeof resetPasswordSchema>;
