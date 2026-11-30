import express from "express";
import config from "../../config/index.js";
import { authRateLimiter } from "../../common/middlewares/rateLimit.js";
import { authenticate } from "../auth/auth.middleware.js";
import * as userController from "./user.controller.js";
import { validate } from "../../common/middlewares/validate.js";
import {
  changePasswordBodySchema,
  updateProfileBodySchema,
} from "./user.validation.js";

const router = express.Router();

router.get("/me", authenticate, userController.getMeController);

// update name and phone only
router.patch(
  "/me",
  authenticate,
  validate({ body: updateProfileBodySchema }),
  userController.updateProfileController,
);

// Counted per user, not per IP: the risk is a stolen token being used to guess
// the current password, and changing IP must not give more attempts.
const changePasswordLimiter = authRateLimiter(
  config.authRateLimit.changePassword,
  { keyGenerator: (req) => req.user.id },
);

// update password
router.patch(
  "/me/password",
  authenticate,
  changePasswordLimiter,
  validate({ body: changePasswordBodySchema }),
  userController.changePasswordController,
);

export default router;
