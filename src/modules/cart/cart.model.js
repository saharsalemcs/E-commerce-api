import mongoose from "mongoose";
import config from "../../config/index.js";

export const MAX_ITEM_QUANTITY = 10;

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
      max: MAX_ITEM_QUANTITY,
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

// The unique index on userId is declared on the field above.
//
// The schema alone does NOT guarantee "one line per variant" or the max-lines
// cap: a unique index cannot look inside one document's array, and the
// validator on `items` does not see a $push done by an update. Both rules are
// enforced by the conditional filters in cart.service.js (addCartItem).

export const Cart = mongoose.model("Cart", cartSchema);
