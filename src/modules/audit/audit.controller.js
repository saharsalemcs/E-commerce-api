import { sendSuccess } from "../../common/utils/response.js";
import * as auditService from "./audit.service.js";

// GET /admin/audit-logs
export const listAuditLogsController = async (req, res) => {
  const { auditLogs, meta } = await auditService.listAuditLogs(
    req.validated.query,
  );

  // `meta` carries page, limit, total and totalPages.
  sendSuccess(res, { data: { auditLogs }, meta });
};
