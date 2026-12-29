import { Router } from "express";
import { validate } from "../../common/middlewares/validate.js";
import { ROLES } from "../../common/constants/roles.js";
import { authenticate, authorize } from "../auth/auth.middleware.js";
import { myOrdersQuerySchema } from "./order.validation.js";
import {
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

export default router;
