import { z } from "zod";
import { canGenerateSlug } from "../../../common/utils/slug.js";

export const createCategoryBodySchema = z.strictObject({
  name: z
    .string({ error: "Category name is required" })
    .trim()
    .min(2, "Name must be at least 2 characters")
    .max(100, "Name must be at most 100 characters")
    .refine(canGenerateSlug, {
      error: "Name must contain letters or digits that can be used in a URL",
    }),
  description: z
    .string()
    .trim()
    .max(500, "Description must be at most 500 characters")
    .optional(),
  isActive: z.boolean().optional(),
});

export const updateCategoryBodySchema = createCategoryBodySchema
  .partial()
  .refine((data) => Object.keys(data).length > 0, {
    error: "At least one field must be provided",
  });

export const categorySlugParamSchema = z.object({
  slug: z.string().min(1).max(100).toLowerCase(),
});
