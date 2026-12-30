import { z } from "zod";

export const objectIdSchema = z
  .string()
  .regex(/^[0-9a-fA-F]{24}$/, "Invalid ObjectId");

export const idParamsSchema = z.object({
  id: objectIdSchema,
});

export const EGYPT_PHONE_REGEX = /^01[0125][0-9]{8}$/;

export const personNameSchema = z
  .string()
  .trim()
  .min(2, "Name must be at least 2 characters")
  .max(40, "Name must be at most 40 characters");

export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .pipe(z.email("Invalid email address"));

export const phoneSchema = z
  .string()
  .trim()
  .regex(EGYPT_PHONE_REGEX, "Invalid Egyptian phone number");

export const utcDateTimeSchema = z.iso.datetime().transform((s) => new Date(s));

export const fieldsAreValid = (payload, fields) =>
  payload.issues.every((issue) => !fields.includes(issue.path?.[0]));
