import { Router } from "express";
import { validate } from "../../common/middlewares/validate.js";
import { ROLES } from "../../common/constants/roles.js";
import { authenticate, authorize } from "../auth/auth.middleware.js";
import {
  cancelOrderBodySchema,
  myOrdersQuerySchema,
} from "./order.validation.js";
import {
  cancelMyOrderController,
  getMyOrderController,
  listMyOrdersController,
} from "./order.controller.js";
import { idParamsSchema } from "../../common/validators/common.js";

const router = Router();

router.use(authenticate, authorize(ROLES.CUSTOMER));

router.get(
  "/",
  validate({ query: myOrdersQuerySchema }),
  listMyOrdersController,
);

router.get("/:id", validate({ params: idParamsSchema }), getMyOrderController);

router.post(
  "/:id/cancel",
  validate({ params: idParamsSchema, body: cancelOrderBodySchema }),
  cancelMyOrderController,
);

export default router;
