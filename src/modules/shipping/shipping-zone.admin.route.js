import { Router } from "express";
import {
  createShippingZoneSchema,
  listShippingZonesQuerySchema,
  updateShippingZoneSchema,
} from "./shipping-zone.validation.js";
import {
  createShippingZoneController,
  deactivateShippingZoneController,
  getShippingZoneController,
  listShippingZonesController,
  updateShippingZoneController,
} from "./shipping-zone.controller.js";
import { validate } from "../../common/middlewares/validate.js";
import { authenticate, authorize } from "../auth/auth.middleware.js";
import { ROLES } from "../../common/constants/roles.js";
import { idParamsSchema } from "../../common/validators/common.js";

const router = Router();

router.use(authenticate, authorize(ROLES.ADMIN));

router
  .route("/")
  .get(
    validate({ query: listShippingZonesQuerySchema }),
    listShippingZonesController,
  )
  .post(
    validate({ body: createShippingZoneSchema }),
    createShippingZoneController,
  );

router
  .route("/:id")
  .get(validate({ params: idParamsSchema }), getShippingZoneController)
  .patch(
    validate({ params: idParamsSchema, body: updateShippingZoneSchema }),
    updateShippingZoneController,
  )
  .delete(
    validate({ params: idParamsSchema }),
    deactivateShippingZoneController,
  );

export default router;
