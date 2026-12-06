import { z } from "zod";
import { SIZE_COLOR_MAX_LENGTH, SKU_MAX_LENGTH } from "./variant.model.js";

const optionalText = z
  .string()
  .trim()
  .max(SIZE_COLOR_MAX_LENGTH)
  .transform((v) => (v === "" ? undefined : v))
  .optional();

export const createVariantBodySchema = z.strictObject({
  sku: z.string().trim().min(1).max(SKU_MAX_LENGTH),
  size: optionalText,
  color: optionalText,
  price: z.number().int("Price must be an integer (piasters)").positive(),
});
