import mongoose from "mongoose";

export const COUPON_TYPES = Object.freeze({
  PERCENT: "percent",
  FIXED: "fixed",
});

// Why a coupon code cannot be applied to a quote (and later to an order).
export const COUPON_REJECTIONS = Object.freeze({
  NOT_FOUND: "not_found",
  INACTIVE: "inactive",
  NOT_STARTED: "not_started",
  EXPIRED: "expired",
  USAGE_LIMIT_REACHED: "usage_limit_reached",
  BELOW_MINIMUM: "below_minimum",
});

const isInteger = {
  validator: Number.isInteger,
  message: "{PATH} must be an integer",
};

const couponSchema = new mongoose.Schema(
  {
    code: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      uppercase: true,
      immutable: true,
    },
    type: {
      type: String,
      required: true,
      enum: Object.values(COUPON_TYPES),
    },
    value: {
      type: Number,
      required: true,
      validate: [
        isInteger,
        {
          validator(v) {
            return this.type === COUPON_TYPES.PERCENT
              ? v >= 1 && v <= 100
              : v > 0;
          },
          message: "value is out of range for this coupon type",
        },
      ],
    },
    maxDiscount: {
      type: Number,
      min: 1,
      validate: [
        isInteger,
        {
          validator() {
            return this.type === COUPON_TYPES.PERCENT;
          },
          message: "maxDiscount is only allowed for percent coupons",
        },
      ],
    },
    minSubtotal: {
      type: Number,
      required: true,
      min: 0,
      default: 0,
      validate: isInteger,
    },
    startsAt: { type: Date, required: true },
    expiresAt: {
      type: Date,
      required: true,
      validate: {
        validator(v) {
          return v > this.startsAt;
        },
        message: "expiresAt must be after startsAt",
      },
    },
    usageLimit: { type: Number, min: 1, validate: isInteger },
    usedCount: {
      type: Number,
      required: true,
      min: 0,
      default: 0,
      validate: [
        isInteger,
        {
          validator(v) {
            return this.usageLimit === undefined || v <= this.usageLimit;
          },
          message: "usedCount cannot be above usageLimit",
        },
      ],
    },
    isActive: { type: Boolean, required: true, default: true },
  },
  { timestamps: true },
);

export const Coupon = mongoose.model("Coupon", couponSchema);
