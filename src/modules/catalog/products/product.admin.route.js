import { Router } from "express";
import { createProductController } from "./product.controller.js";
import { validate } from "../../../common/middlewares/validate.js";
import { createProductBodySchema } from "./product.validation.js";
import { authenticate, authorize } from "../../auth/auth.middleware.js";
import { ROLES } from "../../../common/constants/roles.js";

const router = Router();

router.use(authenticate, authorize(ROLES.ADMIN, ROLES.CATALOG_MANAGER));

router.post(
  "/",
  validate({ body: createProductBodySchema }),
  createProductController,
);

export default router;
