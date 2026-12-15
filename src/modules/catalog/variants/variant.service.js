import mongoose from "mongoose";
import AppError from "../../../common/errors/AppError.js";
import { Product } from "../products/product.model.js";
import { MAX_VARIANTS_PER_PRODUCT, Variant } from "./variant.model.js";
import { recordAudit } from "../../audit/audit.service.js";
import {
  AUDIT_ACTIONS,
  AUDIT_ENTITY_TYPES,
} from "../../../common/constants/audit.js";

export const createVariant = async (productId, { sku, size, color, price }) => {
  const productExists = await Product.exists({ _id: productId }).select("_id");
  if (!productExists) {
    throw new AppError("Product not found", 404);
  }

  const count = await Variant.countDocuments({ productId });
  if (count >= MAX_VARIANTS_PER_PRODUCT) {
    throw new AppError(
      `A product can have at most ${MAX_VARIANTS_PER_PRODUCT} variants`,
      409,
    );
  }

  return Variant.create({ productId, sku, size, color, price });
};

export const updateVariant = async (actor, productId, variantId, updates) => {
  return mongoose.connection.transaction(async (session) => {
    // Variant.findOneAndUpdate(filter, update, options)
    const before = await Variant.findOneAndUpdate(
      { _id: variantId, productId },
      { $set: updates },
      { session, returnDocument: "before", runValidators: true },
    );
    if (!before) {
      throw new AppError("Variant not found", 404);
    }

    // Audit only when the price REALLY changed (same value = no entry).
    if (updates.price !== undefined && updates.price !== before.price) {
      await recordAudit(
        {
          actor: { id: actor.id, role: actor.role },
          action: AUDIT_ACTIONS.VARIANT_PRICE_CHANGED,
          entityType: AUDIT_ENTITY_TYPES.VARIANT,
          entityId: before._id,
          changes: {
            price: { before: before.price, after: updates.price },
          },
        },
        { session },
      );
    }

    return Variant.findById(variantId).session(session);
  });
};
