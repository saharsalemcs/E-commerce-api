import { Router } from "express";
import { validate } from "../../common/middlewares/validate.js";
import { ROLES } from "../../common/constants/roles.js";
import { authenticate, authorize } from "../auth/auth.middleware.js";
import { createOrderController } from "./order.controller.js";
import { createOrderBodySchema } from "./order.validation.js";

const router = Router();

router.use(authenticate, authorize(ROLES.CUSTOMER));

router.post(
  "/",
  validate({ body: createOrderBodySchema }),
  createOrderController,
);

export default router;
