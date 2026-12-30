import { z } from "zod";
import {
  ORDER_STATUSES,
  PAYMENT_METHODS,
  PAYMENT_STATUSES,
} from "./orderConstants.js";
import { couponCodeInputSchema } from "../coupons/coupon.validation.js";
import { paginationQuerySchema } from "../../common/utils/pagination.js";
import {
  emailSchema,
  objectIdSchema,
  utcDateTimeSchema,
} from "../../common/validators/common.js";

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

const statusSchema = z.enum(Object.values(ORDER_STATUSES));
export const listOrdersQuerySchema = paginationQuerySchema
  .extend({
    status: z
      .union([statusSchema, z.array(statusSchema)])
      .transform((value) => [value].flat())
      .optional(),
    paymentStatus: z.enum(Object.values(PAYMENT_STATUSES)).optional(),
    from: utcDateTimeSchema.optional(),
    to: utcDateTimeSchema.optional(),
    orderNumber: z.string().trim().toUpperCase().min(1).max(50).optional(),
    email: emailSchema.optional(),
    userId: objectIdSchema.optional(),
    sort: z.enum(["oldest", "newest"]).default("oldest"),
  })
  .refine((q) => !q.from || !q.to || new Date(q.from) <= new Date(q.to), {
    message: "from must be before to",
    path: ["from"],
  });
