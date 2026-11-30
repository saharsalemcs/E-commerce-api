import bcrypt from "bcryptjs";
import { z } from "zod";
import {
  emailSchema,
  personNameSchema,
  phoneSchema,
} from "../../common/validators/common.js";

const PASSWORD_MIN_LENGTH = 8;

export const newPasswordSchema = z
  .string()
  .min(
    PASSWORD_MIN_LENGTH,
    `Password must be at least ${PASSWORD_MIN_LENGTH} characters`,
  )
  // bcrypt ignores everything after 72 bytes, so reject instead of truncating.
  .refine((value) => !bcrypt.truncates(value), "Password is too long");

export const registerBodySchema = z
  .strictObject({
    name: personNameSchema,
    email: emailSchema,
    phone: phoneSchema,
    password: newPasswordSchema,
    passwordConfirm: z.string(),
  })
  .refine((data) => data.password === data.passwordConfirm, {
    message: "Passwords do not match",
    path: ["passwordConfirm"],
    // Run even when unrelated fields fail, so all errors are reported at once. => collecting all not fail-fast
    when: (payload) =>
      payload.issues.every(
        (issue) => !["password", "passwordConfirm"].includes(issue.path?.[0]),
      ),
  });

export const loginBodySchema = z.strictObject({
  email: emailSchema,
  password: z.string().min(1, "Password is required"),
});

export const forgotPasswordBodySchema = z.strictObject({
  email: emailSchema,
});

export const resetPasswordBodySchema = z
  .strictObject({
    token: z.string().trim().min(1, "Token is required"),
    newPassword: newPasswordSchema,
    passwordConfirm: z.string().min(1, "Password confirm is required"),
  })
  .refine((d) => d.newPassword === d.passwordConfirm, {
    message: "Passwords do not match",
    path: ["passwordConfirm"],
    // Run even when unrelated fields (the token) fail, like register.
    when: (payload) =>
      payload.issues.every(
        (issue) =>
          !["newPassword", "passwordConfirm"].includes(issue.path?.[0]),
      ),
  });
