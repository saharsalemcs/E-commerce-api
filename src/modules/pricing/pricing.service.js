import AppError from "../../common/errors/AppError.js";
import { CURRENCY } from "../../common/constants/currency.js";
import { Cart } from "../cart/cart.model.js";
import {
  findPurchasableVariants,
  findVariantDisplayDetails,
} from "../catalog/variants/variant.service.js";
import { findActiveZoneByGovernorate } from "../shipping/shipping-zone.service.js";
import { getUserAddress } from "../users/addresses/address.service.js";
import { COUPON_TYPES } from "../coupons/coupon.model.js";
import { getApplicableCoupon } from "../coupons/coupon.service.js";

export const LINE_ISSUES = Object.freeze({
  UNAVAILABLE: "unavailable",
  INSUFFICIENT_STOCK: "insufficient_stock",
});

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
      productId: variant.productId,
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

export const priceCart = async (userId, { session } = {}) => {
  const cart = await Cart.findOne({ userId })
    .select("items")
    .session(session ?? null)
    .lean();
  const cartItems = cart?.items ?? [];

  if (cartItems.length === 0) return { items: [], subtotal: 0 };

  const variantIds = cartItems.map((item) => item.variantId);
  const purchasable = await findPurchasableVariants(variantIds, { session });

  const missingIds = variantIds.filter((id) => !purchasable.has(String(id)));
  const unavailableDetails =
    missingIds.length > 0
      ? await findVariantDisplayDetails(missingIds, { session })
      : new Map();

  return priceCartLines(cartItems, purchasable, unavailableDetails);
};

const issueMessage = (line) =>
  line.issue === LINE_ISSUES.INSUFFICIENT_STOCK
    ? `Only ${line.availableQuantity} left in stock`
    : "This item is no longer available";

export const calculateDiscount = ({ type, value, maxDiscount }, subtotal) => {
  let discount;

  if (type === COUPON_TYPES.PERCENT) {
    const totalPercent = subtotal * value;
    discount = (totalPercent - (totalPercent % 100)) / 100;
    if (maxDiscount != null) discount = Math.min(maxDiscount, discount);
  } else {
    discount = value;
  }

  return Math.min(discount, subtotal);
};

// The single checkout calculation, shared by the quote and order creation. It
// returns the full records (address, zone, coupon) so the order can take its
// snapshot from the same read that produced the total.
export const priceCheckout = async (
  userId,
  addressId,
  couponCode,
  { session } = {},
) => {
  const { items, subtotal } = await priceCart(userId, { session });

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

  const address = await getUserAddress(userId, addressId, { session });

  const zone = await findActiveZoneByGovernorate(address.governorate, {
    session,
  });
  if (!zone) {
    throw new AppError(`We do not deliver to ${address.governorate} yet`, 409);
  }

  let discount = 0;
  let coupon = null;

  if (couponCode) {
    coupon = await getApplicableCoupon(couponCode, subtotal, new Date(), {
      session,
    });
    discount = calculateDiscount(coupon, subtotal);
  }

  const shippingFee = zone.fee;
  const total = subtotal - discount + shippingFee;

  return {
    items,
    address,
    zone,
    coupon,
    subtotal,
    shippingFee,
    discount,
    total,
    currency: CURRENCY,
  };
};

export const buildQuote = async (userId, addressId, couponCode) => {
  const { items, subtotal, shippingFee, discount, total, currency, coupon } =
    await priceCheckout(userId, addressId, couponCode);

  return {
    items,
    subtotal,
    shippingFee,
    discount,
    total,
    currency,
    coupon: coupon && {
      code: coupon.code,
      type: coupon.type,
      value: coupon.value,
    },
  };
};
