import express from "express";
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

// update password
router.patch(
  "/me/password",
  authenticate,
  validate({ body: changePasswordBodySchema }),
  userController.changePasswordController,
);

export default router;
