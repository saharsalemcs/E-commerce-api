import { Router } from "express";
import {
  createProductController,
  deactivateProductController,
  updateProductController,
} from "./product.controller.js";
import { validate } from "../../../common/middlewares/validate.js";
import {
  createProductBodySchema,
  updateProductBodySchema,
} from "./product.validation.js";
import { authenticate, authorize } from "../../auth/auth.middleware.js";
import { ROLES } from "../../../common/constants/roles.js";
import { idParamsSchema } from "../../../common/validators/common.js";

const router = Router();

router.use(authenticate, authorize(ROLES.ADMIN, ROLES.CATALOG_MANAGER));

router.post(
  "/",
  validate({ body: createProductBodySchema }),
  createProductController,
);

router
  .route("/:id")
  .patch(
    validate({ body: updateProductBodySchema, params: idParamsSchema }),
    updateProductController,
  )
  .delete(validate({ params: idParamsSchema }), deactivateProductController);

export default router;
