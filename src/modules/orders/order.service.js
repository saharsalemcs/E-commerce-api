import AppError from "../../common/errors/AppError.js";
import { ROLES } from "../../common/constants/roles.js";
import { clearCart } from "../cart/cart.service.js";
import { priceCheckout } from "../pricing/pricing.service.js";
import { Order } from "./order.model.js";
import { generateOrderNumber } from "./orderNumber.js";
import {
  ORDER_STATUSES,
  ORDER_STATUS_LABELS,
  PAYMENT_STATUS_LABELS,
} from "./orderConstants.js";
import mongoose from "mongoose";
import { deductStockForOrder } from "../catalog/inventory/inventory.service.js";
import { consumeCoupon } from "../coupons/coupon.service.js";
import { paginate } from "../../common/utils/pagination.js";

const MAX_ATTEMPTS = 3;

const toOrderItem = (line) => ({
  productId: line.productId,
  variantId: line.variantId,
  sku: line.sku,
  title: line.productTitle,
  size: line.size ?? undefined,
  color: line.color ?? undefined,
  unitPrice: line.unitPrice,
  quantity: line.quantity,
  lineTotal: line.lineTotal,
});

const toShippingAddress = (address) => ({
  recipientName: address.recipientName,
  phone: address.phone,
  governorate: address.governorate,
  city: address.city,
  street: address.street,
  building: address.building,
  apartment: address.apartment,
  notes: address.notes,
});

const toCouponSnapshot = (coupon) =>
  coupon
    ? {
        couponId: coupon._id,
        code: coupon.code,
        type: coupon.type,
        value: coupon.value,
        maxDiscount: coupon.maxDiscount,
      }
    : undefined;

export const toOrderResponse = (order) => {
  const {
    userId,
    __v,
    paidById,
    cancelledById,
    statusHistory,
    ...publicFields
  } = order.toObject();

  return {
    ...publicFields,
    statusLabel: ORDER_STATUS_LABELS[order.status],
    paymentStatusLabel: PAYMENT_STATUS_LABELS[order.paymentStatus],
    statusHistory: statusHistory.map(({ byId, ...entry }) => entry),
  };
};

const placeOrder = async (userId, input, session) => {
  const { addressId, couponCode, expectedTotal, paymentMethod } = input;
  const checkout = await priceCheckout(userId, addressId, couponCode, {
    session,
  });

  if (expectedTotal !== undefined && expectedTotal !== checkout.total) {
    const message = "The total has changed";
    throw new AppError(message, 409, [
      { field: "body.expectedTotal", message, total: checkout.total },
    ]);
  }
  const [order] = await Order.create(
    [
      {
        orderNumber: generateOrderNumber(),
        userId,
        items: checkout.items.map(toOrderItem),
        shippingAddress: toShippingAddress(checkout.address),
        coupon: toCouponSnapshot(checkout.coupon),
        subtotal: checkout.subtotal,
        discount: checkout.discount,
        shippingZoneName: checkout.zone.name,
        shippingFee: checkout.shippingFee,
        total: checkout.total,
        currency: checkout.currency,
        paymentMethod,
        statusHistory: [
          {
            status: ORDER_STATUSES.PENDING,
            byId: userId,
            byRole: ROLES.CUSTOMER,
          },
        ],
      },
    ],
    { session },
  );

  await deductStockForOrder(
    {
      actor: { id: userId, role: ROLES.CUSTOMER },
      orderId: order._id,
      items: order.items,
    },
    { session },
  );

  if (checkout.coupon) {
    await consumeCoupon(checkout.coupon._id, { session });
  }

  await clearCart(userId, { session });

  return order;
};

export const createOrder = async (userId, input) => {
  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt += 1) {
    try {
      let order;
      await mongoose.connection.transaction(async (session) => {
        order = await placeOrder(userId, input, session);
      });
      return toOrderResponse(order);
    } catch (err) {
      if (err.code === 11000 && err.keyPattern?.orderNumber) continue;
      throw err;
    }
  }
  throw new AppError("Could not place the order, please try again", 409);
};

const toOrderSummary = (order) => ({
  _id: order._id,
  orderNumber: order.orderNumber,
  createdAt: order.createdAt,
  status: order.status,
  statusLabel: ORDER_STATUS_LABELS[order.status],
  itemCount: order.items.reduce((sum, item) => sum + item.quantity, 0),
  total: order.total,
  currency: order.currency,
});

export const listMyOrders = async (userId, { page, limit, status }) => {
  const filter = { userId, ...(status && { status }) };

  const { items, meta } = await paginate(Order, {
    filter,
    select: "orderNumber createdAt status items.quantity total currency",
    page,
    limit,
  });

  return { orders: items.map(toOrderSummary), meta };
};

export const getMyOrder = async (userId, orderId) => {
  const order = await Order.findOne({ _id: orderId, userId });
  if (!order) throw new AppError("Order not found", 404);

  return toOrderResponse(order);
};
