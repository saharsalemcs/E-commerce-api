import mongoose from "mongoose";
import { STOCK_ADJUSTMENT_REASONS } from "../../../common/constants/inventory.js";
import { Variant } from "../variants/variant.model.js";
import AppError from "../../../common/errors/AppError.js";
import { recordAudit } from "../../audit/audit.service.js";
import {
  AUDIT_ACTIONS,
  AUDIT_ENTITY_TYPES,
} from "../../../common/constants/audit.js";
import { LINE_ISSUES } from "../../../common/constants/lineIssues.js";

export const createStockAdjustment = async (
  actor,
  variantId,
  { change, reason, note },
) => {
  return mongoose.connection.transaction(async (session) => {
    const isInitial = reason === STOCK_ADJUSTMENT_REASONS.INITIAL_STOCK;

    const filter = isInitial
      ? { _id: variantId, initialStockSet: false }
      : { _id: variantId, initialStockSet: true, stock: { $gte: -change } };

    const update = isInitial
      ? { $inc: { stock: change }, $set: { initialStockSet: true } }
      : { $inc: { stock: change } };

    const before = await Variant.findOneAndUpdate(filter, update, {
      session,
      returnDocument: "before",
    });

    if (!before) {
      // The filter didn't match (no variant (404) OR InitialStock error (409)). Read again
      const variant = await Variant.findById(variantId)
        .select("initialStockSet")
        .session(session);
      if (!variant) throw new AppError("Variant not found", 404);

      if (isInitial) {
        throw new AppError(
          "Initial stock was already set for this variant",
          409,
        );
      }

      if (!variant.initialStockSet) {
        throw new AppError(
          "Set the initial stock first (reason: initial_stock)",
          409,
        );
      }
      throw new AppError("Insufficient stock for this adjustment", 409);
    }

    await recordAudit(
      {
        actor: { id: actor.id, role: actor.role },
        action: AUDIT_ACTIONS.INVENTORY_ADJUSTED,
        entityType: AUDIT_ENTITY_TYPES.VARIANT,
        entityId: before._id,
        changes: {
          stock: { before: before.stock, after: before.stock + change },
          change,
          ...(note && { note }),
        },
        reason,
      },
      { session },
    );

    return Variant.findById(variantId).session(session);
  });
};

export const deductStockForOrder = async (
  { actor, orderId, items },
  { session },
) => {
  for (const { variantId, quantity } of items) {
    const before = await Variant.findOneAndUpdate(
      { _id: variantId, stock: { $gte: quantity } },
      { $inc: { stock: -quantity } },
      { session, returnDocument: "before" },
    );

    if (!before) {
      const current = await Variant.findById(variantId)
        .select("stock")
        .session(session);
      const available = current?.stock ?? 0;

      throw new AppError(
        "Some items in your cart cannot be ordered right now",
        409,
        [
          {
            field: `cart.items.${variantId}`,
            message: `Only ${available} left in stock`,
            variantId,
            issue: LINE_ISSUES.INSUFFICIENT_STOCK,
            availableQuantity: available,
          },
        ],
      );
    }

    await recordAudit(
      {
        actor,
        action: AUDIT_ACTIONS.STOCK_DEDUCTED_BY_ORDER,
        entityType: AUDIT_ENTITY_TYPES.VARIANT,
        entityId: variantId,
        changes: {
          stock: { before: before.stock, after: before.stock - quantity },
        },
        metadata: { orderId },
      },
      { session },
    );
  }
};

export const restoreStockForOrder = async (
  { actor, orderId, items },
  { session },
) => {
  for (const { variantId, quantity } of items) {
    const before = await Variant.findOneAndUpdate(
      { _id: variantId },
      { $inc: { stock: quantity } },
      { session, returnDocument: "before" },
    );

    if (!before) throw new Error(`Variant ${variantId} of order is missing`);

    await recordAudit(
      {
        actor,
        action: AUDIT_ACTIONS.STOCK_RESTORED_BY_CANCELLATION,
        entityType: AUDIT_ENTITY_TYPES.VARIANT,
        entityId: variantId,
        changes: {
          stock: { before: before.stock, after: before.stock + quantity },
        },
        metadata: { orderId },
      },
      { session },
    );
  }
};
