export const AUDIT_ENTITY_TYPES = Object.freeze({
  USER: "user",
  PRODUCT: "product",
  VARIANT: "variant",
});

export const AUDIT_ACTIONS = Object.freeze({
  USER_ROLE_CHANGED: "user.role_changed",
  USER_ACTIVATED: "user.activated",
  USER_DEACTIVATED: "user.deactivated",

  PRODUCT_CREATED: "product.created",

  VARIANT_PRICE_CHANGED: "variant.price_changed",
  INVENTORY_ADJUSTED: "inventory.adjusted",
});
