import express from "express";
import config from "../../config/index.js";
import { authRateLimiter } from "../../common/middlewares/rateLimit.js";
import { validate } from "../../common/middlewares/validate.js";
import {
  forgotPasswordBodySchema,
  loginBodySchema,
  registerBodySchema,
  resetPasswordBodySchema,
} from "./auth.validation.js";
import * as authController from "./auth.controller.js";

const router = express.Router();
const limits = config.authRateLimit;

router.post(
  "/register",
  authRateLimiter(limits.register),
  validate({ body: registerBodySchema }),
  authController.registerController,
);

router.post(
  "/login",
  authRateLimiter(limits.login),
  validate({ body: loginBodySchema }),
  authController.loginController,
);

router.post(
  "/forgot-password",
  authRateLimiter(limits.forgotPassword),
  validate({ body: forgotPasswordBodySchema }),
  authController.forgotPasswordController,
);
router.post(
  "/reset-password",
  authRateLimiter(limits.resetPassword),
  validate({ body: resetPasswordBodySchema }),
  authController.resetPasswordController,
);

export default router;
