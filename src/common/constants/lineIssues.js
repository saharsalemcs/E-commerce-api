// Why a cart line cannot be bought as it is now. Shared by pricing (cart view,
// quote, order) and by the stock deduction of the inventory module.
export const LINE_ISSUES = Object.freeze({
  UNAVAILABLE: "unavailable",
  INSUFFICIENT_STOCK: "insufficient_stock",
});
