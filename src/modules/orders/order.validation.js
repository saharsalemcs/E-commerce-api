import { z } from "zod";
import { ORDER_STATUSES, PAYMENT_METHODS } from "./orderConstants.js";
import { couponCodeInputSchema } from "../coupons/coupon.validation.js";
import { paginationQuerySchema } from "../../common/utils/pagination.js";

export const createOrderBodySchema = z.strictObject({
  addressId: z.string().regex(/^[a-f\d]{24}$/i, "Invalid id"),
  paymentMethod: z.enum(Object.values(PAYMENT_METHODS)),
  couponCode: couponCodeInputSchema,
  expectedTotal: z.int().min(0).optional(),
});

export const myOrdersQuerySchema = paginationQuerySchema.extend({
  status: z.enum(Object.values(ORDER_STATUSES)).optional(),
});

export const cancelOrderBodySchema = z
  .strictObject({
    reason: z.string().trim().max(300).optional(),
  })
  .default({});
