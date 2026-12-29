export const AUDIT_ENTITY_TYPES = Object.freeze({
  USER: "user",
  PRODUCT: "product",
  VARIANT: "variant",
  SHIPPING_ZONE: "shipping_zone",
  COUPON: "coupon",
});

export const AUDIT_ACTIONS = Object.freeze({
  USER_ROLE_CHANGED: "user.role_changed",
  USER_ACTIVATED: "user.activated",
  USER_DEACTIVATED: "user.deactivated",

  PRODUCT_CREATED: "product.created",

  VARIANT_PRICE_CHANGED: "variant.price_changed",
  INVENTORY_ADJUSTED: "inventory.adjusted",

  SHIPPING_ZONE_CREATED: "shipping_zone.created",
  SHIPPING_ZONE_FEE_CHANGED: "shipping_zone.fee_changed",

  COUPON_CREATED: "coupon.created",
  COUPON_UPDATED: "coupon.updated",
  COUPON_DEACTIVATED: "coupon.deactivated",

  STOCK_DEDUCTED_BY_ORDER: "stock.deducted_by_order",
});
