import { Router } from "express";
import { validate } from "../../common/middlewares/validate.js";
import { ROLES } from "../../common/constants/roles.js";
import {
  addCartItemController,
  clearCartController,
  getCartController,
  removeCartItemController,
  updateCartItemController,
} from "./cart.controller.js";
import {
  addCartItemBodySchema,
  cartItemParamsSchema,
  updateCartItemBodySchema,
} from "./cart.validation.js";
import { authenticate, authorize } from "../auth/auth.middleware.js";

const router = Router();

// Customers only: staff get 403.
router.use(authenticate, authorize(ROLES.CUSTOMER));

// POST /api/v1/cart/items
router.post(
  "/items",
  validate({ body: addCartItemBodySchema }),
  addCartItemController,
);

router.get("/", getCartController);

router.patch(
  "/items/:variantId",
  validate({ params: cartItemParamsSchema, body: updateCartItemBodySchema }),
  updateCartItemController,
);

router.delete(
  "/items/:variantId",
  validate({ params: cartItemParamsSchema }),
  removeCartItemController,
);

router.delete("/", clearCartController);

export default router;
