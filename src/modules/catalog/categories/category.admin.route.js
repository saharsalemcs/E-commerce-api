import { Router } from "express";
import { createCategoryBodySchema } from "./category.validation.js";
import { createCategoryController } from "./category.controller.js";
import { validate } from "../../../common/middlewares/validate.js";
import { authenticate, authorize } from "../../auth/auth.middleware.js";
import { ROLES } from "../../../common/constants/roles.js";

const router = Router();
router.use(authenticate, authorize(ROLES.ADMIN, ROLES.CATALOG_MANAGER));

router
  .route("/")
  .post(validate({ body: createCategoryBodySchema }), createCategoryController);

export default router;
