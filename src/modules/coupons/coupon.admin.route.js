import { Router } from "express";
import { ROLES } from "../../common/constants/roles.js";
import { idParamsSchema } from "../../common/validators/common.js";
import { validate } from "../../common/middlewares/validate.js";
import { createCouponBodySchema } from "./coupon.validation.js";
import {
  createCouponController,
  getCouponController,
} from "./coupon.controller.js";
import { authenticate, authorize } from "../auth/auth.middleware.js";

const router = Router();

router.use(authenticate, authorize(ROLES.ADMIN));

router.post(
  "/",
  validate({ body: createCouponBodySchema }),
  createCouponController,
);

router.get("/:id", validate({ params: idParamsSchema }), getCouponController);

export default router;
