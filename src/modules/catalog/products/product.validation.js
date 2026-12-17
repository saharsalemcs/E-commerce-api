import { z } from "zod";
import { objectIdSchema } from "../../../common/validators/common.js";
import {
  MAX_ATTRIBUTE_NAME_LENGTH,
  MAX_ATTRIBUTE_VALUE_LENGTH,
  MAX_ATTRIBUTES,
  MAX_IMAGES,
  MAX_SEARCH_LENGTH,
} from "./product.model.js";

import { canGenerateSlug } from "../../../common/utils/slug.js";
import { createVariantBodySchema } from "../variants/variant.validation.js";
import { MAX_VARIANTS_PER_PRODUCT } from "../variants/variant.model.js";
import { paginationQuerySchema } from "../../../common/utils/pagination.js";

const imageUrl = z
  .url({ protocol: /^https?$/, error: "Image must be a valid http(s) URL" })
  .max(2048);

const attributeSchema = z.strictObject({
  name: z.string().trim().min(1).max(MAX_ATTRIBUTE_NAME_LENGTH),
  value: z.string().trim().min(1).max(MAX_ATTRIBUTE_VALUE_LENGTH),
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
    variants: z
      .array(createVariantBodySchema)
      .min(1)
      .max(MAX_VARIANTS_PER_PRODUCT),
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

// Public list: GET /api/v1/products   (all query values arrive as strings)
export const PRODUCT_SORT_VALUES = [
  "newest",
  "price_asc",
  "price_desc",
  "relevance",
];

const piasters = z.coerce.number().pipe(z.int().positive());
export const listProductsQuerySchema = paginationQuerySchema
  .extend({
    q: z.string().trim().min(1).max(MAX_SEARCH_LENGTH).optional(),
    category: z.string().trim().toLowerCase().min(1).max(100).optional(),
    minPrice: piasters.optional(),
    maxPrice: piasters.optional(),
    inStock: z.stringbool().optional(),
    sort: z.enum(PRODUCT_SORT_VALUES).default("newest"),
  })
  .refine(
    (q) =>
      q.minPrice === undefined ||
      q.maxPrice === undefined ||
      q.minPrice <= q.maxPrice,
    {
      path: ["minPrice"],
      message: "minPrice must not be greater than maxPrice",
    },
  )
  .refine((query) => query.sort !== "relevance" || query.q !== undefined, {
    path: ["sort"],
    message: "sort=relevance requires q",
  });

export const productSlugParamSchema = z.object({
  slug: z.string().min(1).max(200).toLowerCase(),
});

export const adminListProductsQuerySchema = paginationQuerySchema.extend({
  isActive: z.stringbool().optional(),
  categoryId: objectIdSchema.optional(),
});
