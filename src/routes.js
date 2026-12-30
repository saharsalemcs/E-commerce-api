import express from "express";
import { sendSuccess } from "./common/utils/response.js";
import authRouter from "./modules/auth/auth.route.js";
import userRouter from "./modules/users/user.route.js";
import addressesRouter from "./modules/users/addresses/address.route.js";
import userAdminRouter from "./modules/users/user.admin.route.js";
import auditRouter from "./modules/audit/audit.route.js";
import categoryAdminRouter from "./modules/catalog/categories/category.admin.route.js";
import categoryRouter from "./modules/catalog/categories/category.route.js";
import productRouter from "./modules/catalog/products/product.route.js";
import productAdminRouter from "./modules/catalog/products/product.admin.route.js";
import variantAdminRouter from "./modules/catalog/variants/variant.admin.route.js";
import inventoryAdjustmentRouter from "./modules/catalog/inventory/inventory.admin.route.js";
import shippingZoneAdminRouter from "./modules/shipping/shipping-zone.admin.route.js";
import couponAdminRouter from "./modules/coupons/coupon.admin.route.js";
import cartRouter from "./modules/cart/cart.route.js";
import checkoutRouter from "./modules/checkout/checkout.route.js";
import orderRouter from "./modules/orders/order.route.js";
import myOrderRouter from "./modules/orders/myOrder.route.js";
import orderAdminRoutes from "./modules/orders/order.admin.route.js";

const router = express.Router();

router.get("/health", (req, res) => {
  sendSuccess(res, { data: { message: "Service is up" } });
});

// One line per module router.
router.use("/auth", authRouter);
router.use("/users", userRouter);
router.use("/users/me/addresses", addressesRouter);
router.use("/users/me/orders", myOrderRouter);
router.use("/categories", categoryRouter);
router.use("/products", productRouter);
router.use("/cart", cartRouter);
router.use("/checkout", checkoutRouter);
router.use("/orders", orderRouter);
// Staff-only routes live under /admin (API convention).
router.use("/admin/users", userAdminRouter);
router.use("/admin/audit-logs", auditRouter);
router.use("/admin/categories", categoryAdminRouter);
router.use("/admin/products", productAdminRouter);
router.use("/admin/products/:id/variants", variantAdminRouter);
router.use(
  "/admin/variants/:variantId/stock-adjustments",
  inventoryAdjustmentRouter,
);
router.use("/admin/shipping-zones", shippingZoneAdminRouter);
router.use("/admin/coupons", couponAdminRouter);
router.use("/admin/orders", orderAdminRoutes);

export default router;
