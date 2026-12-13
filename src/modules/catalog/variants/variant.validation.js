import { z } from "zod";
import { SIZE_COLOR_MAX_LENGTH, SKU_MAX_LENGTH } from "./variant.model.js";

const optionalText = z
  .string()
  .trim()
  .max(SIZE_COLOR_MAX_LENGTH)
  .transform((v) => (v === "" ? undefined : v))
  .optional();

const clearableText = z.string().trim().min(1).max(50).nullable().optional();

const priceSchema = z
  .number()
  .int("Price must be an integer (piasters)")
  .positive();

export const createVariantBodySchema = z.strictObject({
  sku: z.string().trim().min(1).max(SKU_MAX_LENGTH),
  size: optionalText,
  color: optionalText,
  price: priceSchema,
});

export const updateVariantBodySchema = z
  .strictObject({
    size: clearableText,
    color: clearableText,
    price: priceSchema.optional(),
    isActive: z.boolean().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    error: "At least one field must be provided",
  });
