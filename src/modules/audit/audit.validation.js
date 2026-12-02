// Zod schema for the audit log list (P2-T10 part 2).
import { z } from "zod";
import {
  AUDIT_ACTIONS,
  AUDIT_ENTITY_TYPES,
} from "../../common/constants/audit.js";
import { paginationQuerySchema } from "../../common/utils/pagination.js";
import { objectIdSchema } from "../../common/validators/common.js";

// True when none of the given fields already failed its own check. A rule that
// compares fields must not add a second, confusing error on top of a field
// that is already invalid.
const fieldsAreValid = (payload, fields) =>
  payload.issues.every((issue) => !fields.includes(issue.path?.[0]));

// An ISO 8601 UTC datetime with seconds, for example `2026-12-01T00:00:00Z`.
// It becomes a Date, so the service never depends on query casting.
const utcDateTimeSchema = z.iso.datetime().transform((s) => new Date(s));

// GET /admin/audit-logs
// Pagination params plus the filters of this list. It stays a normal
// `z.object`, so unknown query params are stripped (decision P1-T06).
// Every filter is optional; an empty value (`?action=`) is a 400.
export const listAuditLogsQuerySchema = paginationQuerySchema
  .extend({
    entityType: z.enum(Object.values(AUDIT_ENTITY_TYPES)).optional(),
    entityId: objectIdSchema.optional(),
    // The id of the user who made the change.
    actor: objectIdSchema.optional(),
    action: z.enum(Object.values(AUDIT_ACTIONS)).optional(),
    // Both ends are inclusive.
    from: utcDateTimeSchema.optional(),
    to: utcDateTimeSchema.optional(),
  })
  // `entityId` alone cannot use the `{ entityType, entityId, createdAt }`
  // index (its first field is `entityType`), and an id means little without
  // its type.
  .refine((q) => q.entityId === undefined || q.entityType !== undefined, {
    message: "entityType is required when entityId is used",
    path: ["entityType"],
    when: (payload) => fieldsAreValid(payload, ["entityType", "entityId"]),
  })
  // A range that ends before it starts can never match anything.
  .refine((q) => q.from === undefined || q.to === undefined || q.from <= q.to, {
    message: "from must be before or equal to to",
    path: ["from"],
    when: (payload) => fieldsAreValid(payload, ["from", "to"]),
  });
