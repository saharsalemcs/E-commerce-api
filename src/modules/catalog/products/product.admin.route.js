import { Router } from "express";
import {
  createProductController,
  deactivateProductController,
  getAdminProductController,
  listAdminProductsController,
  updateProductController,
} from "./product.controller.js";
import { validate } from "../../../common/middlewares/validate.js";
import {
  adminListProductsQuerySchema,
  createProductBodySchema,
  updateProductBodySchema,
} from "./product.validation.js";
import { authenticate, authorize } from "../../auth/auth.middleware.js";
import { ROLES } from "../../../common/constants/roles.js";
import { idParamsSchema } from "../../../common/validators/common.js";

const router = Router();

router.use(authenticate, authorize(ROLES.ADMIN, ROLES.CATALOG_MANAGER));

router
  .route("/")
  .post(validate({ body: createProductBodySchema }), createProductController)
  .get(
    validate({ query: adminListProductsQuerySchema }),
    listAdminProductsController,
  );

router
  .route("/:id")
  .get(validate({ params: idParamsSchema }), getAdminProductController)
  .patch(
    validate({ body: updateProductBodySchema, params: idParamsSchema }),
    updateProductController,
  )
  .delete(validate({ params: idParamsSchema }), deactivateProductController);

export default router;
