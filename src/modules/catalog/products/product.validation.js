import { z } from "zod";
import { objectIdSchema } from "../../../common/validators/common.js";
import {
  MAX_ATTRIBUTE_NAME_LENGTH,
  MAX_ATTRIBUTE_VALUE_LENGTH,
  MAX_ATTRIBUTES,
  MAX_IMAGES,
} from "./product.model.js";
import {
  SIZE_COLOR_MAX_LENGTH,
  SKU_MAX_LENGTH,
} from "../variants/variant.model.js";
import { canGenerateSlug } from "../../../common/utils/slug.js";

const MAX_VARIANTS = 50;

const optionalText = z
  .string()
  .trim()
  .max(SIZE_COLOR_MAX_LENGTH)
  .transform((v) => (v === "" ? undefined : v))
  .optional();

const imageUrl = z
  .url({ protocol: /^https?$/, error: "Image must be a valid http(s) URL" })
  .max(2048);

const attributeSchema = z.strictObject({
  name: z.string().trim().min(1).max(MAX_ATTRIBUTE_NAME_LENGTH),
  value: z.string().trim().min(1).max(MAX_ATTRIBUTE_VALUE_LENGTH),
});

const variantSchema = z.strictObject({
  sku: z.string().trim().min(1).max(SKU_MAX_LENGTH),
  size: optionalText,
  color: optionalText,
  price: z.number().int("Price must be an integer (piasters)").positive(),
});

const productFields = {
  title: z
    .string({ error: "product title is required" })
    .trim()
    .min(2, "title must be at least 2 characters")
    .max(200, "title must be at most 200 characters")
    .refine(canGenerateSlug, {
      error: "Title must contain letters or digits that can be used in a URL",
    }),
  description: z
    .string()
    .trim()
    .min(1, "description must not be empty")
    .max(5000, "Description must be at most 5000 characters"),
  categoryId: objectIdSchema,
  images: z.array(imageUrl).max(MAX_IMAGES).optional(),
  attributes: z.array(attributeSchema).max(MAX_ATTRIBUTES).optional(),
};

export const createProductBodySchema = z
  .strictObject({
    ...productFields,
    variants: z.array(variantSchema).min(1).max(MAX_VARIANTS),
  })
  .superRefine((body, ctx) => {
    const seenSkus = new Set();
    const seenCombos = new Set();

    body.variants.forEach((v, i) => {
      // sku is stored uppercase; size/color are case-insensitive; missing = empty.
      const sku = v.sku.toUpperCase();
      if (seenSkus.has(sku)) {
        ctx.addIssue({
          code: "custom",
          path: ["variants", i, "sku"],
          message: "Duplicate SKU in request",
        });
      }
      seenSkus.add(sku);

      const combo = JSON.stringify([
        (v.size ?? "").toLowerCase(),
        (v.color ?? "").toLowerCase(),
      ]);
      if (seenCombos.has(combo)) {
        ctx.addIssue({
          code: "custom",
          path: ["variants", i],
          message: "Duplicate size + color in request",
        });
      }
      seenCombos.add(combo);
    });
  });

export const updateProductBodySchema = z
  .strictObject({
    ...productFields,
    isActive: z.boolean(),
  })
  .partial()
  .refine((data) => Object.keys(data).length > 0, {
    error: "At least one field must be provided",
  });
