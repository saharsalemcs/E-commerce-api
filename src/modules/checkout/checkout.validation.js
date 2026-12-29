import { z } from "zod";
import { couponCodeInputSchema } from "../coupons/coupon.validation.js";

export const quoteBodySchema = z.strictObject({
  addressId: z.string().regex(/^[a-f\d]{24}$/i, "Invalid id"),
  couponCode: couponCodeInputSchema,
});
