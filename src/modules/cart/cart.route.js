import { Router } from "express";
import { validate } from "../../common/middlewares/validate.js";
import { ROLES } from "../../common/constants/roles.js";
import { addCartItemController, getCartController } from "./cart.controller.js";
import { addCartItemBodySchema } from "./cart.validation.js";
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

export default router;
