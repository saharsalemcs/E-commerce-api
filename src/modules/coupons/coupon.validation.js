import { z } from "zod";
import { COUPON_TYPES } from "./coupon.model.js";

const code = z
  .string()
  .trim()
  .transform((s) => s.toUpperCase())
  .pipe(
    z
      .string()
      .regex(/^[A-Z0-9_-]{3,20}$/, "Code must be 3-20 chars: A-Z, 0-9, - or _"),
  );

const common = {
  code,
  minSubtotal: z.number().int().min(0).default(0),
  startsAt: z.coerce.date(),
  expiresAt: z.coerce.date(),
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
