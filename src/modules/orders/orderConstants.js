export const ORDER_STATUSES = Object.freeze({
  PENDING: "pending",
  ACCEPTED: "accepted",
  PACKING: "packing",
  SHIPPED: "shipped",
  DELIVERED: "delivered",
  CANCELLED: "cancelled",
});

export const CUSTOMER_CANCELLABLE_STATUSES = Object.freeze([
  ORDER_STATUSES.PENDING,
  ORDER_STATUSES.ACCEPTED,
]);

export const STAFF_TRANSITIONS = Object.freeze({
  [ORDER_STATUSES.PENDING]: [ORDER_STATUSES.ACCEPTED, ORDER_STATUSES.CANCELLED],
  [ORDER_STATUSES.ACCEPTED]: [ORDER_STATUSES.PACKING, ORDER_STATUSES.CANCELLED],
  [ORDER_STATUSES.PACKING]: [ORDER_STATUSES.SHIPPED, ORDER_STATUSES.CANCELLED],
  [ORDER_STATUSES.SHIPPED]: [ORDER_STATUSES.DELIVERED],
  [ORDER_STATUSES.DELIVERED]: [],
  [ORDER_STATUSES.CANCELLED]: [],
});

export const PAYMENT_STATUSES = Object.freeze({
  PENDING: "pending",
  PAID: "paid",
  VOIDED: "voided",
});

export const PAYMENT_METHODS = Object.freeze({ COD: "cod" });

// Labels from docs/design/order-state-machine.md, section 5.
export const ORDER_STATUS_LABELS = Object.freeze({
  [ORDER_STATUSES.PENDING]: "Pending confirmation",
  [ORDER_STATUSES.ACCEPTED]: "Accepted",
  [ORDER_STATUSES.PACKING]: "Being packed",
  [ORDER_STATUSES.SHIPPED]: "Shipped",
  [ORDER_STATUSES.DELIVERED]: "Delivered",
  [ORDER_STATUSES.CANCELLED]: "Cancelled",
});

export const PAYMENT_STATUS_LABELS = Object.freeze({
  [PAYMENT_STATUSES.PENDING]: "Payment on delivery",
  [PAYMENT_STATUSES.PAID]: "Paid",
  [PAYMENT_STATUSES.VOIDED]: "No payment due (cancelled)",
});
