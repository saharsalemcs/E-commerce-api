import { Router } from "express";
import {
  createCategoryBodySchema,
  updateCategoryBodySchema,
} from "./category.validation.js";
import {
  createCategoryController,
  deactivateCategoryController,
  updateCategoryController,
} from "./category.controller.js";
import { validate } from "../../../common/middlewares/validate.js";
import { authenticate, authorize } from "../../auth/auth.middleware.js";
import { ROLES } from "../../../common/constants/roles.js";
import { idParamsSchema } from "../../../common/validators/common.js";

const router = Router();
router.use(authenticate, authorize(ROLES.ADMIN, ROLES.CATALOG_MANAGER));

router
  .route("/")
  .post(validate({ body: createCategoryBodySchema }), createCategoryController);

router
  .route("/:id")
  .patch(
    validate({ body: updateCategoryBodySchema, params: idParamsSchema }),
    updateCategoryController,
  )
  .delete(validate({ params: idParamsSchema }), deactivateCategoryController);

export default router;
