export const ROLES = Object.freeze({
  CUSTOMER: "customer",
  ADMIN: "admin",
  CATALOG_MANAGER: "catalog_manager",
  ORDER_OPERATOR: "order_operator",
});

// "Staff" means every role except customer. These are the only roles an admin
// can give to a new account; customers create their own accounts by registering.
export const STAFF_ROLES = Object.freeze([
  ROLES.ADMIN,
  ROLES.CATALOG_MANAGER,
  ROLES.ORDER_OPERATOR,
]);
