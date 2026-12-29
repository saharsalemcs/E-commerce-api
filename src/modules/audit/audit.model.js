import mongoose from "mongoose";
import {
  AUDIT_ACTIONS,
  AUDIT_ENTITY_TYPES,
} from "../../common/constants/audit.js";

import { ROLES } from "../../common/constants/roles.js";

const auditLogSchema = new mongoose.Schema(
  {
    actor: {
      id: { type: mongoose.Schema.Types.ObjectId, required: true },
      role: { type: String, required: true, enum: Object.values(ROLES) },
    },
    action: {
      type: String,
      required: true,
      enum: Object.values(AUDIT_ACTIONS),
    },
    entityType: {
      type: String,
      required: true,
      enum: Object.values(AUDIT_ENTITY_TYPES),
    },
    entityId: {
      type: mongoose.Schema.Types.ObjectId,
      required: true,
    },
    changes: { type: mongoose.Schema.Types.Mixed, required: true },
    metadata: { type: mongoose.Schema.Types.Mixed },
    reason: { type: String, trim: true, maxLength: 300 },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
    versionKey: false,
  },
);

auditLogSchema.index({ entityType: 1, entityId: 1, createdAt: -1 });
auditLogSchema.index({ "actor.id": 1, createdAt: -1 });
auditLogSchema.index({ action: 1, createdAt: -1 });
auditLogSchema.index({ createdAt: -1 });

const blockedQueryOps = [
  "updateOne",
  "updateMany",
  "replaceOne",
  "findOneAndUpdate",
  "findOneAndReplace",
  "findOneAndDelete",
  "deleteOne",
  "deleteMany",
];

for (const op of blockedQueryOps) {
  auditLogSchema.pre(op, function () {
    throw new Error("Audit logs are append-only");
  });
}

auditLogSchema.pre("save", function () {
  if (!this.isNew) throw new Error("Audit logs are append-only");
});

export const AuditLog = mongoose.model("AuditLog", auditLogSchema);
