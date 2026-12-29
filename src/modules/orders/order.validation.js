import { z } from "zod";
import { PAYMENT_METHODS } from "./orderConstants.js";
import { couponCodeInputSchema } from "../coupons/coupon.validation.js";

export const createOrderBodySchema = z.strictObject({
  addressId: z.string().regex(/^[a-f\d]{24}$/i, "Invalid id"),
  paymentMethod: z.enum(Object.values(PAYMENT_METHODS)),
  couponCode: couponCodeInputSchema,
  expectedTotal: z.int().min(0).optional(),
});
