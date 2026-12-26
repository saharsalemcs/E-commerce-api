import { z } from "zod";

export const quoteBodySchema = z.strictObject({
  addressId: z.string().regex(/^[a-f\d]{24}$/i, "Invalid id"),
  couponCode: z.string().trim().toUpperCase().min(1).max(20).optional(),
});
