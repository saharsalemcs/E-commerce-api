import express from "express";
import { authenticate, authorize } from "../../auth/auth.middleware.js";
import { ROLES } from "../../../common/constants/roles.js";
import { validate } from "../../../common/middlewares/validate.js";
import { idParamsSchema } from "../../../common/validators/common.js";
import {
  createVariantBodySchema,
  updateVariantBodySchema,
  variantParamsSchema,
} from "./variant.validation.js";
import {
  createVariantController,
  updateVariantController,
} from "./variant.controller.js";

const router = express.Router({ mergeParams: true });

router.use(authenticate, authorize(ROLES.ADMIN, ROLES.CATALOG_MANAGER));

// POST /api/v1/admin/products/:id/variants
router.post(
  "/",
  validate({ params: idParamsSchema, body: createVariantBodySchema }),
  createVariantController,
);

// PATCH /api/v1/admin/products/:id/variants/:variantId
router.patch(
  "/:variantId",
  validate({ params: variantParamsSchema, body: updateVariantBodySchema }),
  updateVariantController,
);

export default router;
