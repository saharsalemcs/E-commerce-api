import { paginate } from "../../common/utils/pagination.js";
import { AuditLog } from "./audit.model.js";

// Pass the `session` of a running transaction so the entry is committed or
// rolled back together with the change it describes. Without it, the entry is
// written on its own, outside any transaction.
//
// Deciding whether anything changed is the caller's job: the caller knows what
// "changed" means for its own data, so it simply does not call this function
// when nothing changed.
export const recordAudit = async (
  { actor, action, entityType, entityId, changes, metadata, reason },
  { session } = {},
) => {
  const [entry] = await AuditLog.create(
    [{ actor, action, entityType, entityId, changes, metadata, reason }],
    { session },
  );

  return entry;
};

// Reads one page of the log, newest first (the default order of `paginate`).
// The input is already validated by `listAuditLogsQuerySchema`.
export const listAuditLogs = async ({
  page,
  limit,
  entityType,
  entityId,
  actor,
  action,
  from,
  to,
}) => {
  // The filter is built field by field, so only these fields can be queried.
  // Mongoose casts the id strings to ObjectId, because the schema knows the
  // type of each path.
  const filter = {};
  if (entityType) filter.entityType = entityType;
  if (entityId) filter.entityId = entityId;
  // The query param is `actor`; the stored field is `actor.id`.
  if (actor) filter["actor.id"] = actor;
  if (action) filter.action = action;

  // `from` and `to` are Dates, and both ends are inclusive.
  if (from || to) {
    filter.createdAt = {};
    if (from) filter.createdAt.$gte = from;
    if (to) filter.createdAt.$lte = to;
  }

  const { items, meta } = await paginate(AuditLog, { filter, page, limit });

  return { auditLogs: items, meta };
};
