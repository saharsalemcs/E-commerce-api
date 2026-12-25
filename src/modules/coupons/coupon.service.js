import mongoose from "mongoose";
import { Coupon } from "./coupon.model.js";
import { recordAudit } from "../audit/audit.service.js";
import {
  AUDIT_ACTIONS,
  AUDIT_ENTITY_TYPES,
} from "../../common/constants/audit.js";
import AppError from "../../common/errors/AppError.js";

const AUDITED_FIELDS = [
  "code",
  "type",
  "value",
  "maxDiscount",
  "minSubtotal",
  "startsAt",
  "expiresAt",
  "usageLimit",
];

export const createCoupon = async (actor, body) => {
  return mongoose.connection.transaction(async (session) => {
    let coupon;

    [coupon] = await Coupon.create(
      [
        {
          code: body.code,
          type: body.type,
          value: body.value,
          maxDiscount: body.maxDiscount,
          minSubtotal: body.minSubtotal,
          startsAt: body.startsAt,
          expiresAt: body.expiresAt,
          usageLimit: body.usageLimit,
        },
      ],
      { session },
    );

    await recordAudit(
      {
        actor: { id: actor.id, role: actor.role },
        action: AUDIT_ACTIONS.COUPON_CREATED,
        entityType: AUDIT_ENTITY_TYPES.COUPON,
        entityId: coupon._id,
        changes: Object.fromEntries(
          AUDITED_FIELDS.filter((field) => coupon[field] !== undefined).map(
            (field) => [field, { before: null, after: coupon[field] }],
          ),
        ),
      },
      { session },
    );

    return coupon;
  });
};

export const getCoupon = async (couponId) => {
  const coupon = await Coupon.findById(couponId);

  if (!coupon) throw new AppError("Coupon not found", 404);
  return coupon;
};
