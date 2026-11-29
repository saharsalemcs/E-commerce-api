// Staff management routes, mounted at /api/v1/admin/users (P2-T05).
// Routes only wire middlewares to controllers; they hold no logic.
import express from "express";
import { ROLES } from "../../common/constants/roles.js";
import { validate } from "../../common/middlewares/validate.js";
import { idParamsSchema } from "../../common/validators/common.js";
import { authenticate, authorize } from "../auth/auth.middleware.js";
import * as userController from "./user.controller.js";
import {
  changeRoleBodySchema,
  changeStatusBodySchema,
  createStaffBodySchema,
  listUsersQuerySchema,
} from "./user.validation.js";

const router = express.Router();

router.use(authenticate, authorize(ROLES.ADMIN));

router
  .route("/")
  .get(
    validate({ query: listUsersQuerySchema }),
    userController.listUsersController,
  )
  .post(
    validate({ body: createStaffBodySchema }),
    userController.createStaffUserController,
  );

// PATCH because only one part of the user changes. Role and status are separate
// endpoints, so each action has its own input and rules.
// A malformed `:id` is rejected by `idParamsSchema` with 400.
router.patch(
  "/:id/role",
  validate({ params: idParamsSchema, body: changeRoleBodySchema }),
  userController.changeUserRoleController,
);

router.patch(
  "/:id/status",
  validate({ params: idParamsSchema, body: changeStatusBodySchema }),
  userController.changeUserStatusController,
);

export default router;
