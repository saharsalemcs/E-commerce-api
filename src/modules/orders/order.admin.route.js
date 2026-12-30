import { Router } from "express";
import { validate } from "../../common/middlewares/validate.js";
import { ROLES } from "../../common/constants/roles.js";
import { authenticate, authorize } from "../auth/auth.middleware.js";
import { listOrdersQuerySchema } from "./order.validation.js";
import {
  getOrderController,
  listOrdersController,
} from "./order.controller.js";
import { idParamsSchema } from "../../common/validators/common.js";

const router = Router();

router.use(authenticate, authorize(ROLES.ADMIN, ROLES.ORDER_OPERATOR));

router.get(
  "/",
  validate({ query: listOrdersQuerySchema }),
  listOrdersController,
);

router.get("/:id", validate({ params: idParamsSchema }), getOrderController);

export default router;
