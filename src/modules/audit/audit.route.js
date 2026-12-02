import { Router } from "express";
import { authenticate, authorize } from "../auth/auth.middleware.js";
import { ROLES } from "../../common/constants/roles.js";
import { validate } from "../../common/middlewares/validate.js";
import { listAuditLogsController } from "./audit.controller.js";
import { listAuditLogsQuerySchema } from "./audit.validation.js";

const router = Router();

router.use(authenticate, authorize(ROLES.ADMIN));

// Read only: the log has no route to create, change or delete an entry.
router.get(
  "/",
  validate({ query: listAuditLogsQuerySchema }),
  listAuditLogsController,
);

export default router;
