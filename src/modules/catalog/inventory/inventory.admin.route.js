import { Router } from "express";
import { authenticate, authorize } from "../../auth/auth.middleware.js";
import { ROLES } from "../../../common/constants/roles.js";
import { validate } from "../../../common/middlewares/validate.js";
import {
  createStockAdjustmentBodySchema,
  variantIdParamsSchema,
} from "./inventory.validation.js";
import { createStockAdjustmentController } from "./inventory.controller.js";

const router = Router({ mergeParams: true });

router.use(authenticate, authorize(ROLES.ADMIN, ROLES.CATALOG_MANAGER));

// POST /api/v1/admin/variants/:variantId/stock-adjustments
router.post(
  "/",
  validate({
    params: variantIdParamsSchema,
    body: createStockAdjustmentBodySchema,
  }),
  createStockAdjustmentController,
);

export default router;
