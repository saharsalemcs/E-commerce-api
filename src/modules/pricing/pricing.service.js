import AppError from "../../common/errors/AppError.js";
import { CURRENCY } from "../../common/constants/currency.js";
import { Cart } from "../cart/cart.model.js";
import {
  findPurchasableVariants,
  findVariantDisplayDetails,
} from "../catalog/variants/variant.service.js";
import { findActiveZoneByGovernorate } from "../shipping/shipping-zone.service.js";
import { getUserAddress } from "../users/addresses/address.service.js";

// Why a cart line cannot be bought as it is now (GET /cart and the quote).
export const LINE_ISSUES = Object.freeze({
  UNAVAILABLE: "unavailable",
  INSUFFICIENT_STOCK: "insufficient_stock",
});

// Pure calculation, no database. `available` means "can be bought as it is
// now"; only those lines are in the subtotal. A line that cannot be bought says
// why in `issue`, and a line with too little stock also says how many pieces
// are left in `availableQuantity`.
// `unavailableDetails` gives the name of the lines that are no longer in the
// shop (variantId string -> display details). It is optional: without it, a
// line that is no longer in the shop has no name.
export const priceCartLines = (
  cartItems,
  purchasable,
  unavailableDetails = new Map(),
) => {
  let subtotal = 0;

  const items = cartItems.map(({ variantId, quantity }) => {
    const variant = purchasable.get(String(variantId));

    if (!variant) {
      const missing = unavailableDetails.get(String(variantId));
      return {
        variantId,
        productTitle: missing?.productTitle ?? null,
        productSlug: missing?.productSlug ?? null,
        sku: missing?.sku ?? null,
        size: missing?.size ?? null,
        color: missing?.color ?? null,
        quantity,
        available: false,
        issue: LINE_ISSUES.UNAVAILABLE,
      };
    }

    const details = {
      variantId,
      productTitle: variant.productTitle,
      productSlug: variant.productSlug,
      sku: variant.sku,
      size: variant.size ?? null,
      color: variant.color ?? null,
      quantity,
      unitPrice: variant.price,
    };

    if (variant.stock < quantity) {
      return {
        ...details,
        available: false,
        issue: LINE_ISSUES.INSUFFICIENT_STOCK,
        availableQuantity: variant.stock,
      };
    }

    const lineTotal = variant.price * quantity;
    subtotal += lineTotal;
    return { ...details, lineTotal, available: true, issue: null };
  });

  return { items, subtotal };
};

export const priceCart = async (userId) => {
  const cart = await Cart.findOne({ userId }).select("items").lean();
  const cartItems = cart?.items ?? [];

  if (cartItems.length === 0) return { items: [], subtotal: 0 };

  const variantIds = cartItems.map((item) => item.variantId);
  const purchasable = await findPurchasableVariants(variantIds);

  const missingIds = variantIds.filter((id) => !purchasable.has(String(id)));
  const unavailableDetails =
    missingIds.length > 0
      ? await findVariantDisplayDetails(missingIds)
      : new Map();

  return priceCartLines(cartItems, purchasable, unavailableDetails);
};

const issueMessage = (line) =>
  line.issue === LINE_ISSUES.INSUFFICIENT_STOCK
    ? `Only ${line.availableQuantity} left in stock`
    : "This item is no longer available";

export const buildQuote = async (userId, addressId) => {
  const { items, subtotal } = await priceCart(userId);

  if (items.length === 0) {
    throw new AppError("Your cart is empty", 409);
  }

  const problems = items.filter((line) => !line.available);
  if (problems.length > 0) {
    throw new AppError(
      "Some items in your cart cannot be ordered right now",
      409,
      problems.map((line) => ({
        field: `cart.items.${line.variantId}`,
        message: issueMessage(line),
        variantId: line.variantId,
        issue: line.issue,
        ...(line.availableQuantity !== undefined && {
          availableQuantity: line.availableQuantity,
        }),
      })),
    );
  }

  const address = await getUserAddress(userId, addressId);

  const zone = await findActiveZoneByGovernorate(address.governorate);
  if (!zone) {
    throw new AppError(`We do not deliver to ${address.governorate} yet`, 409);
  }

  const discount = 0;
  const shippingFee = zone.fee;
  const total = subtotal - discount + shippingFee;

  return {
    items,
    subtotal,
    shippingFee,
    discount,
    total,
    currency: CURRENCY,
  };
};
