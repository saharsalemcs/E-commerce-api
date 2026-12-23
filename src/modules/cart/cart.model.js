import mongoose from "mongoose";
import config from "../../config/index.js";

export const MAX_QUANTITY_PER_LINE = 99;

const isInteger = {
  validator: Number.isInteger,
  message: "{PATH} must be an integer",
};

const cartItemSchema = new mongoose.Schema(
  {
    variantId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Variant",
      required: true,
    },
    quantity: {
      type: Number,
      required: true,
      min: 1,
      max: MAX_QUANTITY_PER_LINE,
      validate: isInteger,
    },
    addedAt: {
      type: Date,
      default: Date.now,
    },
  },

  { _id: false },
);

const cartSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      unique: true,
      immutable: true,
    },
    items: {
      type: [cartItemSchema],
      default: [],
      validate: {
        validator: (arr) => arr.length <= config.cart.maxLines,
        message: `items cannot exceed ${config.cart.maxLines} lines`,
      },
    },
  },
  { timestamps: true },
);

export const Cart = mongoose.model("Cart", cartSchema);
