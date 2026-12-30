import mongoose from "mongoose";
import {
  ORDER_STATUSES,
  PAYMENT_METHODS,
  PAYMENT_STATUSES,
} from "./orderConstants.js";
import { CURRENCY } from "../../common/constants/currency.js";

const isInteger = {
  validator: Number.isInteger,
  message: "{PATH} must be an integer",
};

const snapshot = { immutable: true };

const money = (extra = {}) => ({
  type: Number,
  required: true,
  min: 0,
  validate: isInteger,
  ...snapshot,
  ...extra,
});

const orderItemSchema = new mongoose.Schema(
  {
    productId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Product",
      required: true,
      ...snapshot,
    },
    variantId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Variant",
      required: true,
      ...snapshot,
    },
    sku: {
      type: String,
      required: true,
      ...snapshot,
    },
    title: { type: String, required: true, ...snapshot },
    size: { type: String, ...snapshot },
    color: { type: String, ...snapshot },
    unitPrice: money({ min: 1 }),
    quantity: {
      type: Number,
      required: true,
      min: 1,
      validate: isInteger,
      ...snapshot,
    },
    lineTotal: money({
      validate: [
        isInteger,
        {
          validator(v) {
            return v === this.unitPrice * this.quantity;
          },
          message: "lineTotal must be unitPrice x quantity",
        },
      ],
    }),
  },
  { _id: false },
);

const shippingAddressSchema = new mongoose.Schema(
  {
    recipientName: { type: String, required: true, trim: true, ...snapshot },
    phone: { type: String, required: true, trim: true, ...snapshot },
    governorate: { type: String, required: true, trim: true, ...snapshot },
    city: { type: String, required: true, trim: true, ...snapshot },
    street: { type: String, required: true, trim: true, ...snapshot },
    building: { type: String, required: true, trim: true, ...snapshot },
    apartment: { type: String, trim: true, ...snapshot },
    notes: { type: String, trim: true, ...snapshot },
  },
  { _id: false },
);

const couponSnapshotSchema = new mongoose.Schema(
  {
    couponId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Coupon",
      required: true,
      ...snapshot,
    },
    code: { type: String, required: true, ...snapshot },
    type: { type: String, required: true, ...snapshot },
    value: { type: Number, required: true, ...snapshot },
    maxDiscount: { type: Number, ...snapshot },
  },
  { _id: false },
);

const statusHistorySchema = new mongoose.Schema(
  {
    status: {
      type: String,
      required: true,
      enum: Object.values(ORDER_STATUSES),
    },
    at: { type: Date, required: true, default: Date.now },
    byId: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    byRole: { type: String },
    note: { type: String },
  },
  { _id: false },
);

const orderSchema = new mongoose.Schema(
  {
    orderNumber: { type: String, required: true, unique: true, ...snapshot },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      ...snapshot,
    },

    items: {
      type: [orderItemSchema],
      required: true,
      ...snapshot,
      validate: {
        validator: (items) => items.length >= 1,
        message: "An order needs at least one item",
      },
    },
    shippingAddress: {
      type: shippingAddressSchema,
      required: true,
      ...snapshot,
    },
    coupon: { type: couponSnapshotSchema, ...snapshot },

    subtotal: money({
      validate: [
        isInteger,
        {
          validator(v) {
            return (
              v === this.items.reduce((sum, item) => sum + item.lineTotal, 0)
            );
          },
          message: "subtotal must equal the sum of the line totals",
        },
      ],
    }),
    discount: money({
      validate: [
        isInteger,
        {
          validator(v) {
            return v <= this.subtotal;
          },
          message: "discount cannot be above the subtotal",
        },
      ],
    }),
    shippingZoneName: { type: String, required: true, ...snapshot },
    shippingFee: money(),
    total: money({
      validate: [
        isInteger,
        {
          validator(v) {
            return v === this.subtotal - this.discount + this.shippingFee;
          },
          message: "total must be subtotal - discount + shippingFee",
        },
      ],
    }),
    currency: { type: String, required: true, default: CURRENCY, ...snapshot },

    status: {
      type: String,
      required: true,
      enum: Object.values(ORDER_STATUSES),
      default: ORDER_STATUSES.PENDING,
    },
    paymentMethod: {
      type: String,
      required: true,
      enum: Object.values(PAYMENT_METHODS),
    },
    paymentStatus: {
      type: String,
      required: true,
      enum: Object.values(PAYMENT_STATUSES),
      default: PAYMENT_STATUSES.PENDING,
    },
    paidAt: { type: Date },
    paidById: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    carrier: { type: String, trim: true },
    trackingNote: { type: String, trim: true },
    shippedAt: { type: Date },
    deliveredAt: { type: Date },
    cancelledAt: { type: Date },
    cancelledById: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    cancelledByRole: { type: String },
    cancellationReason: { type: String, trim: true, maxLength: 300 },
    statusHistory: {
      type: [statusHistorySchema],
      validate: {
        validator: (history) => history.length >= 1,
        message: "statusHistory needs at least one entry",
      },
    },
  },
  { timestamps: true },
);

orderSchema.index({ userId: 1, createdAt: -1 });
orderSchema.index({ status: 1, createdAt: -1, _id: -1 });
orderSchema.index({ createdAt: -1, _id: -1 });

export const Order = mongoose.model("Order", orderSchema);
