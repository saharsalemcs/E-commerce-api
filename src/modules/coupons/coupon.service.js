import mongoose from "mongoose";
import { Coupon, COUPON_TYPES, COUPON_REJECTIONS } from "./coupon.model.js";
import { recordAudit } from "../audit/audit.service.js";
import {
  AUDIT_ACTIONS,
  AUDIT_ENTITY_TYPES,
} from "../../common/constants/audit.js";
import AppError from "../../common/errors/AppError.js";
import { paginate } from "../../common/utils/pagination.js";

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

const statusFilter = (status, now) => {
  switch (status) {
    case "inactive":
      return { isActive: false };
    case "upcoming":
      return { isActive: true, startsAt: { $gt: now } };
    case "expired":
      return { isActive: true, expiresAt: { $lte: now } };
    case "active":
      return {
        isActive: true,
        startsAt: { $lte: now },
        expiresAt: { $gt: now },
      };
    default:
      return {};
  }
};

export const listCoupons = async ({ page, limit, status }) => {
  const filter = statusFilter(status, new Date());

  const { items, meta } = await paginate(Coupon, { filter, page, limit });

  return { coupons: items, meta };
};

const LOCKED_AFTER_USE = ["value", "maxDiscount", "minSubtotal"];

const UPDATE_AUDITED_FIELDS = [
  "value",
  "maxDiscount",
  "minSubtotal",
  "startsAt",
  "expiresAt",
  "usageLimit",
];

const sameValue = (a, b) => {
  if (a instanceof Date && b instanceof Date)
    return a.getTime() === b.getTime();
  return (a ?? null) === (b ?? null);
};

const auditActor = (actor) => ({ id: actor.id, role: actor.role });

export const updateCoupon = async (actor, couponId, body) => {
  return mongoose.connection.transaction(async (session) => {
    const current = await Coupon.findById(couponId).session(session);
    if (!current) throw new AppError("Coupon not found", 404);

    const changed = Object.keys(body).filter(
      (field) => !sameValue(body[field], current[field]),
    );
    if (changed.length === 0) return current;

    const next = (field) =>
      body[field] === undefined ? current[field] : body[field];

    if (next("expiresAt") <= next("startsAt")) {
      throw new AppError("expiresAt must be after startsAt", 400);
    }
    if (current.type === COUPON_TYPES.PERCENT && next("value") > 100) {
      throw new AppError("A percent coupon value cannot be above 100", 400);
    }
    if (
      current.type === COUPON_TYPES.FIXED &&
      typeof body.maxDiscount === "number"
    ) {
      throw new AppError(
        "maxDiscount is only allowed for percent coupons",
        400,
      );
    }

    const $set = {};
    const $unset = {};
    for (const field of changed) {
      if (body[field] === null) $unset[field] = "";
      else $set[field] = body[field];
    }
    const update = {};
    if (Object.keys($set).length > 0) update.$set = $set;
    if (Object.keys($unset).length > 0) update.$unset = $unset;

    const lockedChange = changed.some((f) => LOCKED_AFTER_USE.includes(f));
    const filter = { _id: couponId };
    if (lockedChange) {
      filter.usedCount = 0;
    } else if (
      changed.includes("usageLimit") &&
      typeof body.usageLimit === "number"
    ) {
      filter.usedCount = { $lte: body.usageLimit };
    }

    const updated = await Coupon.findOneAndUpdate(filter, update, {
      session,
      returnDocument: "after",
    });

    if (!updated) {
      const now = await Coupon.findById(couponId).session(session);
      if (!now) throw new AppError("Coupon not found", 404);

      if (lockedChange && now.usedCount > 0) {
        throw new AppError(
          "value, maxDiscount and minSubtotal cannot change after the coupon has been used",
          409,
        );
      }
      if (
        changed.includes("usageLimit") &&
        typeof body.usageLimit === "number" &&
        body.usageLimit < now.usedCount
      ) {
        throw new AppError(
          `usageLimit cannot be below the used count (${now.usedCount})`,
          409,
        );
      }
      throw new AppError("The coupon changed meanwhile, please try again", 409);
    }

    const changes = Object.fromEntries(
      UPDATE_AUDITED_FIELDS.filter((field) => changed.includes(field)).map(
        (field) => [
          field,
          { before: current[field] ?? null, after: updated[field] ?? null },
        ],
      ),
    );
    if (Object.keys(changes).length > 0) {
      await recordAudit(
        {
          actor: auditActor(actor),
          action: AUDIT_ACTIONS.COUPON_UPDATED,
          entityType: AUDIT_ENTITY_TYPES.COUPON,
          entityId: updated._id,
          changes,
        },
        { session },
      );
    }

    if (changed.includes("isActive") && updated.isActive === false) {
      await recordAudit(
        {
          actor: auditActor(actor),
          action: AUDIT_ACTIONS.COUPON_DEACTIVATED,
          entityType: AUDIT_ENTITY_TYPES.COUPON,
          entityId: updated._id,
          changes: { isActive: { before: true, after: false } },
        },
        { session },
      );
    }

    return updated;
  });
};

export const deactivateCoupon = async (actor, couponId) => {
  return mongoose.connection.transaction(async (session) => {
    const coupon = await Coupon.findOneAndUpdate(
      { _id: couponId, isActive: true },
      { $set: { isActive: false } },
      { returnDocument: "after", session },
    );

    if (!coupon) {
      const exists = await Coupon.exists({ _id: couponId }).session(session);
      if (!exists) throw new AppError("Coupon not found", 404);
      return;
    }

    await recordAudit(
      {
        actor: auditActor(actor),
        action: AUDIT_ACTIONS.COUPON_DEACTIVATED,
        entityType: AUDIT_ENTITY_TYPES.COUPON,
        entityId: coupon._id,
        changes: { isActive: { before: true, after: false } },
      },
      { session },
    );
  });
};

const couponRejection = (statusCode, reason, message, extra = {}) =>
  new AppError(message, statusCode, [
    { field: "couponCode", message, reason, ...extra },
  ]);

const usageLimitError = () =>
  couponRejection(
    409,
    COUPON_REJECTIONS.USAGE_LIMIT_REACHED,
    "This coupon has reached its usage limit",
  );

// Returns the coupon when it can be applied to this subtotal, otherwise throws
// with a distinct `reason`. Unknown code: 404; any other reason: 409.
// The usage limit is a friendly read only; the guarantee is the conditional
// update in `consumeCoupon`, inside the order transaction.
export const getApplicableCoupon = async (
  code,
  subtotal,
  now = new Date(),
  { session } = {},
) => {
  const coupon = await Coupon.findOne({ code })
    .session(session ?? null)
    .lean();

  if (!coupon) {
    throw couponRejection(
      404,
      COUPON_REJECTIONS.NOT_FOUND,
      "This coupon code does not exist",
    );
  }
  if (!coupon.isActive) {
    throw couponRejection(
      409,
      COUPON_REJECTIONS.INACTIVE,
      "This coupon is no longer active",
    );
  }
  if (coupon.startsAt > now) {
    throw couponRejection(
      409,
      COUPON_REJECTIONS.NOT_STARTED,
      "This coupon is not valid yet",
    );
  }
  if (coupon.expiresAt <= now) {
    throw couponRejection(
      409,
      COUPON_REJECTIONS.EXPIRED,
      "This coupon has expired",
    );
  }
  if (coupon.usageLimit != null && coupon.usedCount >= coupon.usageLimit) {
    throw usageLimitError();
  }
  if (subtotal < coupon.minSubtotal) {
    throw couponRejection(
      409,
      COUPON_REJECTIONS.BELOW_MINIMUM,
      "Your order is below the minimum amount for this coupon",
      { minSubtotal: coupon.minSubtotal },
    );
  }

  return coupon;
};

// Counts one use of the coupon, only while the limit is not reached (no limit =
// unlimited). The check and the write are one update. It must run inside the
// order transaction, so a later failure also gives the use back.
export const consumeCoupon = async (couponId, { session }) => {
  const result = await Coupon.updateOne(
    {
      _id: couponId,
      $or: [
        { usageLimit: null },
        { $expr: { $lt: ["$usedCount", "$usageLimit"] } },
      ],
    },
    { $inc: { usedCount: 1 } },
    { session },
  );

  if (result.matchedCount === 0) {
    throw usageLimitError();
  }
};

export const releaseCoupon = async (couponId, { session }) => {
  await Coupon.updateOne(
    { _id: couponId, usedCount: { $gt: 0 } },
    { $inc: { usedCount: -1 } },
    { session },
  );
};
