import { z } from "zod";
import { SIZE_COLOR_MAX_LENGTH, SKU_MAX_LENGTH } from "./variant.model.js";
import { objectIdSchema } from "../../../common/validators/common.js";

const optionalText = z
  .string()
  .trim()
  .max(SIZE_COLOR_MAX_LENGTH)
  .transform((v) => (v === "" ? undefined : v))
  .optional();

// On update, size and color can be changed but not cleared: `""` and `null`

const updatableText = z
  .string()
  .trim()
  .min(1)
  .max(SIZE_COLOR_MAX_LENGTH)
  .optional();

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
    size: updatableText,
    color: updatableText,
    price: priceSchema.optional(),
    isActive: z.boolean().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    error: "At least one field must be provided",
  });

// PATCH /admin/products/:id/variants/:variantId
export const variantParamsSchema = z.strictObject({
  id: objectIdSchema,
  variantId: objectIdSchema,
});
