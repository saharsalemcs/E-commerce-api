import { Router } from "express";
import { ROLES } from "../../common/constants/roles.js";
import { idParamsSchema } from "../../common/validators/common.js";
import { validate } from "../../common/middlewares/validate.js";
import {
  createCouponBodySchema,
  listCouponsQuerySchema,
  updateCouponBodySchema,
} from "./coupon.validation.js";
import {
  createCouponController,
  deactivateCouponController,
  getCouponController,
  listCouponsController,
  updateCouponController,
} from "./coupon.controller.js";
import { authenticate, authorize } from "../auth/auth.middleware.js";

const router = Router();

router.use(authenticate, authorize(ROLES.ADMIN));

router
  .route("/")
  .post(validate({ body: createCouponBodySchema }), createCouponController)
  .get(validate({ query: listCouponsQuerySchema }), listCouponsController);

router
  .route("/:id")
  .get(validate({ params: idParamsSchema }), getCouponController)
  .patch(
    validate({ params: idParamsSchema, body: updateCouponBodySchema }),
    updateCouponController,
  )
  .delete(validate({ params: idParamsSchema }), deactivateCouponController);

export default router;
