import { z } from "zod";
import { objectIdSchema } from "../../common/validators/common.js";
import { MAX_ITEM_QUANTITY } from "./cart.model.js";

export const addCartItemBodySchema = z.strictObject({
  variantId: objectIdSchema,
  quantity: z.number().int().min(1).max(MAX_ITEM_QUANTITY),
});

export const updateCartItemBodySchema = z.strictObject({
  quantity: z.number().int().min(1).max(MAX_ITEM_QUANTITY),
});

export const cartItemParamsSchema = z.strictObject({
  variantId: objectIdSchema,
});
