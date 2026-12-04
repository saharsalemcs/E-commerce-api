import { z } from "zod";
import { objectIdSchema } from "../../../common/validators/common.js";
import {
  MAX_ATTRIBUTE_NAME_LENGTH,
  MAX_ATTRIBUTE_VALUE_LENGTH,
  MAX_ATTRIBUTES,
  MAX_IMAGES,
} from "./product.model.js";

const MAX_VARIANTS = 50;

const optionalText = z
  .string()
  .trim()
  .max(50)
  .transform((v) => (v === "" ? undefined : v))
  .optional();

const imageUrl = z
  .string()
  .trim()
  .url("Invalid image URL")
  .refine((u) => /^https?:\/\//i.test(u), "Image URL must be http or https");

const attributeSchema = z.strictObject({
  name: z.string().trim().min(1).max(MAX_ATTRIBUTE_NAME_LENGTH),
  value: z.string().trim().min(1).max(MAX_ATTRIBUTE_VALUE_LENGTH),
});

const variantSchema = z.strictObject({
  sku: z.string().trim().min(1).max(64),
  size: optionalText,
  color: optionalText,
  price: z.number().int("Price must be an integer (piasters)").positive(),
});

export const createProductBodySchema = z.strictObject({
  title: z
    .string({ error: "product title is required" })
    .trim()
    .min(2, "title must be at least 2 characters")
    .max(200, "title must be at most 100 characters"),
  description: z
    .string()
    .trim()
    .min(1, "description must be at least 2 characters")
    .max(5000, "Description must be at most 500 characters")
    .optional(),
  categoryId: objectIdSchema,
  images: z.array(imageUrl).max(MAX_IMAGES).default([]),
  attributes: z.array(attributeSchema).max(MAX_ATTRIBUTES).default([]),
  variants: z.array(variantSchema).min(1).max(MAX_VARIANTS),
});
