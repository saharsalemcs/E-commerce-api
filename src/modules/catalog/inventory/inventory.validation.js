import { z } from "zod";
import { STOCK_ADJUSTMENT_REASONS } from "../../../common/constants/inventory.js";
import { objectIdSchema } from "../../../common/validators/common.js";

const MAX_CHANGE = 1_000_000;

export const createStockAdjustmentBodySchema = z
  .strictObject({
    change: z
      .int("Change must be an integer")
      .min(-MAX_CHANGE)
      .max(MAX_CHANGE)
      .refine((n) => n !== 0, "Change must not be zero"),

    reason: z.enum(Object.values(STOCK_ADJUSTMENT_REASONS)),

    note: z.string().trim().min(1).max(500).optional(),
  })
  .superRefine((body, ctx) => {
    if (
      body.change < 0 &&
      body.reason === STOCK_ADJUSTMENT_REASONS.INITIAL_STOCK
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["change"],
        message: "initial_stock must be a positive change",
      });
    }
  });

export const variantIdParamsSchema = z.object({
  variantId: objectIdSchema,
});
