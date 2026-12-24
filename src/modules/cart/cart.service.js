import mongoose from "mongoose";
import AppError from "../../common/errors/AppError.js";
import config from "../../config/index.js";
import {
  findPurchasableVariant,
  findPurchasableVariants,
  findVariantDisplayDetails,
} from "../catalog/variants/variant.service.js";
import { Cart, MAX_ITEM_QUANTITY } from "./cart.model.js";

const MAX_ATTEMPTS = 3;

// Why a cart line cannot be bought as it is now (shown by GET /cart).
const LINE_ISSUES = Object.freeze({
  UNAVAILABLE: "unavailable",
  INSUFFICIENT_STOCK: "insufficient_stock",
});

const maxLineQuantity = (variant) => Math.min(MAX_ITEM_QUANTITY, variant.stock);

const limitError = (stock) =>
  new AppError(
    stock < MAX_ITEM_QUANTITY
      ? "Not enough stock for this quantity"
      : `Maximum quantity per item is ${MAX_ITEM_QUANTITY}`,
    409,
  );

const findLine = (cart, variantId) =>
  cart.items.find((item) => item.variantId.equals(variantId));

// Total number of pieces in the cart (sum of quantities, not number of lines).
const countPieces = (cart) =>
  cart.items.reduce((sum, item) => sum + item.quantity, 0);

export const addCartItem = async (userId, { variantId, quantity }) => {
  const maxLines = config.cart.maxLines;

  const variant = await findPurchasableVariant(variantId);

  if (!variant) throw new AppError("Variant not found", 404);

  const limit = maxLineQuantity(variant);
  if (quantity > limit) throw limitError(variant.stock);

  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt += 1) {
    // A) the line exists: add to it, but only if the TOTAL stays <= limit.
    // The condition is in the filter, and the `$` in the update refers to the
    // element that matched THAT condition.
    const incremented = await Cart.findOneAndUpdate(
      {
        userId,
        items: {
          $elemMatch: { variantId, quantity: { $lte: limit - quantity } },
        },
      },
      { $inc: { "items.$.quantity": quantity } },
      { returnDocument: "after" },
    );
    if (incremented) {
      return {
        item: {
          variantId,
          quantity: findLine(incremented, variantId).quantity,
        },
        cartItemCount: countPieces(incremented),
      };
    }

    // B) no line for this variant yet, and the cart still has room.
    const pushed = await Cart.findOneAndUpdate(
      {
        userId,
        "items.variantId": { $ne: variantId },
        $expr: { $lt: [{ $size: "$items" }, maxLines] },
      },
      // addedAt is set here on purpose: an update does not go through the
      // same path as save(), so we do not rely on the schema default.
      { $push: { items: { variantId, quantity, addedAt: new Date() } } },
      { returnDocument: "after" },
    );
    if (pushed) {
      return {
        item: { variantId, quantity },
        cartItemCount: countPieces(pushed),
      };
    }

    // Nothing matched. Read once to find out why.
    const cart = await Cart.findOne({ userId }).select("items");

    // C) first item ever: create the cart.
    if (!cart) {
      try {
        const created = await Cart.create({
          userId,
          items: [{ variantId, quantity }],
        });
        return {
          item: { variantId, quantity },
          cartItemCount: countPieces(created),
        };
      } catch (err) {
        if (err.code === 11000) continue; // another request created it first: retry
        throw err;
      }
    }

    const line = findLine(cart, variantId);
    if (line) {
      if (line.quantity + quantity <= limit) continue; // changed meanwhile: retry
      throw limitError(variant.stock);
    }
    if (cart.items.length < maxLines) continue; // changed meanwhile: retry
    throw new AppError(
      `The cart can hold at most ${maxLines} different items`,
      409,
    );
  }

  throw new AppError("Could not update the cart, please try again", 409);
};

// `available` means "can be bought as it is now". Only those lines are in the
// subtotal. A line that cannot be bought says why in `issue`, and a line with
// too little stock also says how many pieces are left in `availableQuantity`.
// `unavailableDetails` gives the name of the lines that are no longer in the
// shop (variantId string -> display details). It is optional: without it, a
// line that is no longer in the shop has no name.
const priceCartLines = (
  cartItems,
  purchasable,
  unavailableDetails = new Map(),
) => {
  let subtotal = 0;

  const items = cartItems.map(({ variantId, quantity }) => {
    const variant = purchasable.get(String(variantId));

    if (!variant) {
      const details = unavailableDetails.get(String(variantId));
      return {
        variantId,
        productTitle: details?.productTitle ?? null,
        productSlug: details?.productSlug ?? null,
        sku: details?.sku ?? null,
        size: details?.size ?? null,
        color: details?.color ?? null,
        quantity,
        available: false,
        issue: LINE_ISSUES.UNAVAILABLE,
      };
    }

    const line = {
      variantId,
      productTitle: variant.productTitle,
      productSlug: variant.productSlug,
      sku: variant.sku,
      size: variant.size ?? null,
      color: variant.color ?? null,
      quantity,
      unitPrice: variant.price,
    };

    if (quantity > variant.stock) {
      return {
        ...line,
        available: false,
        issue: LINE_ISSUES.INSUFFICIENT_STOCK,
        availableQuantity: variant.stock,
      };
    }

    const lineTotal = variant.price * quantity;
    subtotal += lineTotal;

    return { ...line, lineTotal, available: true, issue: null };
  });

  return { items, subtotal };
};

export const getCart = async (userId) => {
  const cart = await Cart.findOne({ userId }).select("items").lean();
  const cartItems = cart?.items ?? [];

  // An empty or missing cart has nothing to look up.
  if (cartItems.length === 0) return { items: [], subtotal: 0 };

  // ONE call for all the lines, not one per line.
  const variantIds = cartItems.map((item) => item.variantId);
  const purchasable = await findPurchasableVariants(variantIds);

  // The names of the lines that can no longer be bought: one more read, only
  // when there is at least one such line.
  const missingIds = variantIds.filter((id) => !purchasable.has(String(id)));
  const unavailableDetails =
    missingIds.length > 0
      ? await findVariantDisplayDetails(missingIds)
      : new Map();

  return priceCartLines(cartItems, purchasable, unavailableDetails);
};

export const updateCartItemQuantity = async (userId, variantId, quantity) => {
  const variant = await findPurchasableVariant(variantId);
  if (!variant) throw new AppError("Variant not found", 404);

  if (quantity > maxLineQuantity(variant)) throw limitError(variant.stock);

  const cart = await Cart.findOneAndUpdate(
    { userId, "items.variantId": variantId },
    { $set: { "items.$.quantity": quantity } },
    { returnDocument: "after" },
  );

  if (!cart) throw new AppError("Cart item not found", 404);

  return {
    item: { variantId, quantity: findLine(cart, variantId).quantity },
    cartItemCount: countPieces(cart),
  };
};

export const removeCartItem = async (userId, variantId) => {
  const result = await Cart.updateOne(
    { userId, "items.variantId": variantId },
    // $pull applies this condition to EACH element as if it were a document
    { $pull: { items: { variantId: new mongoose.Types.ObjectId(variantId) } } },
  );

  if (result.matchedCount === 0) throw new AppError("Cart item not found", 404);
};

export const clearCart = async (userId) => {
  await Cart.updateOne({ userId }, { $set: { items: [] } });
};
