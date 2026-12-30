import AppError from "../../common/errors/AppError.js";
import { ROLES } from "../../common/constants/roles.js";
import { clearCart } from "../cart/cart.service.js";
import { priceCheckout } from "../pricing/pricing.service.js";
import { Order } from "./order.model.js";
import { generateOrderNumber } from "./orderNumber.js";
import {
  ORDER_STATUSES,
  ORDER_STATUS_LABELS,
  PAYMENT_METHODS,
  PAYMENT_STATUSES,
  STAFF_TRANSITIONS,
  PAYMENT_STATUS_LABELS,
} from "./orderConstants.js";
import mongoose from "mongoose";
import {
  deductStockForOrder,
  restoreStockForOrder,
} from "../catalog/inventory/inventory.service.js";
import { consumeCoupon, releaseCoupon } from "../coupons/coupon.service.js";
import { recordAudit } from "../audit/audit.service.js";
import {
  AUDIT_ACTIONS,
  AUDIT_ENTITY_TYPES,
} from "../../common/constants/audit.js";
import { paginate } from "../../common/utils/pagination.js";
import { findUserIdByEmail, findUsersByIds } from "../users/user.service.js";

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
  const { statusHistory, ...publicFields } = order.toObject();

  return {
    ...publicFields,
    statusLabel: ORDER_STATUS_LABELS[order.status],
    paymentStatusLabel: PAYMENT_STATUS_LABELS[order.paymentStatus],
    statusHistory: statusHistory.map(({ ...entry }) => entry),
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

export const cancelOrder = async ({
  orderId,
  actor,
  allowedStatuses,
  ownerId,
  reason,
}) => {
  // ownership { _id: "o1", userId: "u1" }
  const ownership = { _id: orderId, ...(ownerId && { userId: ownerId }) };

  let order;

  await mongoose.connection.transaction(async (session) => {
    order = await Order.findOneAndUpdate(
      { ...ownership, status: { $in: allowedStatuses } },
      {
        $set: {
          status: ORDER_STATUSES.CANCELLED,
          paymentStatus: PAYMENT_STATUSES.VOIDED,
          cancelledAt: new Date(),
          cancelledById: actor.id,
          cancelledByRole: actor.role,
          cancellationReason: reason,
        },
        $push: {
          statusHistory: {
            status: ORDER_STATUSES.CANCELLED,
            byId: actor.id,
            byRole: actor.role,
          },
        },
      },
      { session, returnDocument: "after", runValidators: true },
    );

    if (!order) {
      const exists = await Order.exists(ownership).session(session);
      if (!exists) throw new AppError("Order not found", 404);
      throw new AppError("This order can no longer be cancelled", 409);
    }

    await restoreStockForOrder(
      { actor, orderId: order._id, items: order.items },
      { session },
    );

    if (order.coupon) {
      await releaseCoupon(order.coupon.couponId, { session });
    }

    const entry = {
      actor,
      entityType: AUDIT_ENTITY_TYPES.ORDER,
      entityId: order._id,
    };
    await recordAudit(
      {
        ...entry,
        action: AUDIT_ACTIONS.ORDER_STATUS_CHANGED,
        changes: {
          status: {
            before: order.statusHistory.at(-2).status,
            after: order.status,
          },
        },
      },
      { session },
    );
    await recordAudit(
      {
        ...entry,
        action: AUDIT_ACTIONS.ORDER_PAYMENT_STATUS_CHANGED,
        changes: {
          paymentStatus: {
            before: PAYMENT_STATUSES.PENDING,
            after: order.paymentStatus,
          },
        },
      },
      { session },
    );
  });

  return toOrderResponse(order);
};

const toQueueRow = (order, customer) => ({
  _id: order._id,
  orderNumber: order.orderNumber,
  createdAt: order.createdAt,
  status: order.status,
  statusLabel: ORDER_STATUS_LABELS[order.status],
  paymentStatus: order.paymentStatus,
  paymentStatusLabel: PAYMENT_STATUS_LABELS[order.paymentStatus],
  total: order.total,
  currency: order.currency,
  customer: customer
    ? { _id: customer._id, name: customer.name, email: customer.email }
    : null,
});

export const listOrders = async ({
  page,
  limit,
  status,
  paymentStatus,
  from,
  to,
  orderNumber,
  email,
  userId,
  sort,
}) => {
  const filter = {
    ...(status && { status: { $in: status } }),
    ...(paymentStatus && { paymentStatus }),
    ...(orderNumber && { orderNumber }),
    ...(userId && { userId }),
    ...((from || to) && {
      createdAt: { ...(from && { $gte: from }), ...(to && { $lte: to }) },
    }),
  };

  if (email) {
    const id = await findUserIdByEmail(email);
    const matches = id && (!userId || String(id) === userId);
    filter.userId = matches ? id : { $in: [] };
  }
  const direction = sort === "newest" ? -1 : 1;
  const { items, meta } = await paginate(Order, {
    filter,
    page,
    limit,
    sort: { createdAt: direction, _id: direction },
    select: "orderNumber userId createdAt status paymentStatus total currency",
  });

  const users = await findUsersByIds(items.map((order) => order.userId));
  const userById = new Map(users.map((u) => [String(u._id), u]));

  return {
    orders: items.map((o) => toQueueRow(o, userById.get(String(o.userId)))),
    meta,
  };
};

export const getOrderForStaff = async (orderId) => {
  const order = await Order.findById(orderId);
  if (!order) throw new AppError("Order not found", 404);

  const [customer] = await findUsersByIds([order.userId]);
  const canMarkPaid =
    order.status === ORDER_STATUSES.DELIVERED &&
    order.paymentMethod === PAYMENT_METHODS.COD &&
    order.paymentStatus === PAYMENT_STATUSES.PENDING;

  return {
    ...toOrderResponse(order),
    customer: customer
      ? {
          _id: customer._id,
          name: customer.name,
          email: customer.email,
          phone: customer.phone,
        }
      : null,
    allowedTransitions: STAFF_TRANSITIONS[order.status],
    allowedPaymentTransitions: canMarkPaid ? [PAYMENT_STATUSES.PAID] : [],
  };
};
