// Zod schemas for the admin user management endpoints (P2-T05).
import { z } from "zod";
import { ROLES, STAFF_ROLES } from "../../common/constants/roles.js";
import { paginationQuerySchema } from "../../common/utils/pagination.js";
import {
  emailSchema,
  personNameSchema,
  phoneSchema,
} from "../../common/validators/common.js";
import { newPasswordSchema } from "../auth/auth.validation.js";

// Longest email address allowed, so a longer search term can never match.
const EMAIL_SEARCH_MAX_LENGTH = 254;

// POST /admin/users
// `strictObject` rejects unknown fields, so a client cannot set `isActive`,
// `passwordHash` or any other field that is not listed here.
export const createStaffBodySchema = z.strictObject({
  // The same field rules as register, defined once.
  name: personNameSchema,
  email: emailSchema,
  phone: phoneSchema,
  password: newPasswordSchema,
  // Staff roles only: `customer` is rejected here.
  // There is no default, so the admin must choose the role on purpose.
  role: z.enum(STAFF_ROLES),
});

// GET /admin/users
// Pagination params plus the filters of this list. It stays a normal
// `z.object`, so unknown query params are stripped (decision P1-T06).
export const listUsersQuerySchema = paginationQuerySchema.extend({
  // Optional filter by exact role. An unknown role is a 400, not an empty list.
  role: z.enum(Object.values(ROLES)).optional(),
  // Optional search by part of the email. It is lowercased because emails are
  // stored in lowercase. It is not format-checked: "ahmed" is a valid search.
  email: z
    .string()
    .trim()
    .toLowerCase()
    .min(1)
    .max(EMAIL_SEARCH_MAX_LENGTH)
    .optional(),
});

// PATCH /admin/users/:id/role
// All four roles are allowed, so staff can also be turned back into customers.
export const changeRoleBodySchema = z.strictObject({
  role: z.enum(Object.values(ROLES)),
});

// PATCH /admin/users/:id/status
// A real JSON boolean is required; the string "false" is rejected instead of
// being coerced (every non-empty string is truthy in JavaScript).
export const changeStatusBodySchema = z.strictObject({
  isActive: z.boolean(),
});

export const updateProfileBodySchema = z
  .strictObject({
    name: personNameSchema.optional(),
    phone: phoneSchema.optional(),
  })
  .refine((d) => Object.keys(d).length > 0, {
    message: "Provide at least one of: name, phone",
  });

export const changePasswordBodySchema = z
  .strictObject({
    currentPassword: z.string().min(1, "Current password is required"),
    newPassword: newPasswordSchema,
    passwordConfirm: z.string(),
  })
  .refine((d) => d.newPassword === d.passwordConfirm, {
    message: "Passwords do not match",
    path: ["passwordConfirm"],
    when: (payload) =>
      payload.issues.every(
        (issue) =>
          !["newPassword", "passwordConfirm"].includes(issue.path?.[0]),
      ),
  })
  .refine((d) => d.newPassword !== d.currentPassword, {
    message: "New password must be different from the current one",
    path: ["newPassword"],
  });
