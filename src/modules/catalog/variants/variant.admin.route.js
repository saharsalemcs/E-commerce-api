import express from "express";
import { authenticate, authorize } from "../../auth/auth.middleware.js";
import { ROLES } from "../../../common/constants/roles.js";
import { validate } from "../../../common/middlewares/validate.js";
import { idParamsSchema } from "../../../common/validators/common.js";
import { createVariantBodySchema } from "./variant.validation.js";
import { createVariantController } from "./variant.controller.js";

const router = express.Router({ mergeParams: true });

router.use(authenticate, authorize(ROLES.ADMIN, ROLES.CATALOG_MANAGER));

router
  .route("/")
  .post(
    validate({ params: idParamsSchema, body: createVariantBodySchema }),
    createVariantController,
  );

export default router;
