import { Router } from "express";
import { validate } from "../../common/middlewares/validate.js";
import { ROLES } from "../../common/constants/roles.js";
import { quoteController } from "./checkout.controller.js";
import { quoteBodySchema } from "./checkout.validation.js";
import { authenticate, authorize } from "../auth/auth.middleware.js";

export const router = Router();

router.use(authenticate, authorize(ROLES.CUSTOMER));

router.post("/quote", validate({ body: quoteBodySchema }), quoteController);

export default router;
