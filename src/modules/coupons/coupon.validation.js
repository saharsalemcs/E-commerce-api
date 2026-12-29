import { z } from "zod";
import { COUPON_TYPES } from "./coupon.model.js";
import { paginationQuerySchema } from "../../common/utils/pagination.js";

export const COUPON_STATUSES = Object.freeze([
  "active",
  "upcoming",
  "expired",
  "inactive",
]);

const code = z
  .string()
  .trim()
  .transform((s) => s.toUpperCase())
  .pipe(
    z
      .string()
      .regex(/^[A-Z0-9_-]{3,20}$/, "Code must be 3-20 chars: A-Z, 0-9, - or _"),
  );

// A full ISO 8601 string in UTC ("2027-01-31T21:59:59Z"), turned into a Date.
// z.coerce.date() is not used: it runs new Date(input), so null, 0 and true
// all become 1970.
const isoDate = z.iso.datetime().transform((s) => new Date(s));

const common = {
  code,
  minSubtotal: z.number().int().min(0).default(0),
  startsAt: isoDate,
  expiresAt: isoDate,
  usageLimit: z.number().int().min(1).optional(),
};

const percentCoupon = z.strictObject({
  ...common,
  type: z.literal(COUPON_TYPES.PERCENT),
  value: z.number().int().min(1).max(100),
  maxDiscount: z.number().int().min(1).optional(),
});

const fixedCoupon = z.strictObject({
  ...common,
  type: z.literal(COUPON_TYPES.FIXED),
  value: z.number().int().min(1),
});

export const createCouponBodySchema = z
  .discriminatedUnion("type", [percentCoupon, fixedCoupon])
  .superRefine((coupon, ctx) => {
    if (coupon.expiresAt <= coupon.startsAt) {
      ctx.addIssue({
        code: "custom",
        path: ["expiresAt"],
        message: "expiresAt must be after startsAt",
      });
    }
    if (coupon.expiresAt <= new Date()) {
      ctx.addIssue({
        code: "custom",
        path: ["expiresAt"],
        message: "expiresAt must be in the future",
      });
    }
  });

export const listCouponsQuerySchema = paginationQuerySchema.extend({
  status: z.enum(COUPON_STATUSES).optional(),
});

export const updateCouponBodySchema = z
  .strictObject({
    value: z.number().int().min(1).optional(),
    maxDiscount: z.number().int().min(1).nullable().optional(),
    minSubtotal: z.number().int().min(0).optional(),
    startsAt: isoDate.optional(),
    expiresAt: isoDate.optional(),
    usageLimit: z.number().int().min(1).nullable().optional(),
    isActive: z.boolean().optional(),
  })
  .refine((b) => Object.keys(b).length > 0, "At least one field is required");

export const couponCodeInputSchema = z
  .string()
  .trim()
  .toUpperCase()
  .min(1)
  .max(20)
  .optional();
