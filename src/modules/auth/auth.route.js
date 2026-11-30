import express from "express";
import { validate } from "../../common/middlewares/validate.js";
import {
  forgotPasswordBodySchema,
  loginBodySchema,
  registerBodySchema,
  resetPasswordBodySchema,
} from "./auth.validation.js";
import * as authController from "./auth.controller.js";

const router = express.Router();

router.post(
  "/register",
  validate({ body: registerBodySchema }),
  authController.registerController,
);

router.post(
  "/login",
  validate({ body: loginBodySchema }),
  authController.loginController,
);

router.post(
  "/forgot-password",
  validate({ body: forgotPasswordBodySchema }),
  authController.forgotPasswordController,
);
router.post(
  "/reset-password",
  validate({ body: resetPasswordBodySchema }),
  authController.resetPasswordController,
);

export default router;
