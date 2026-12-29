import mongoose from "mongoose";
import AppError from "../../../common/errors/AppError.js";
import { Product } from "../products/product.model.js";
import { Category } from "../categories/category.model.js";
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

export const findPurchasableVariants = async (variantIds, { session } = {}) => {
  const variants = await Variant.find({
    _id: { $in: variantIds },
    isActive: true,
  })
    .select("productId sku size color price stock")
    .session(session ?? null)
    .lean();

  const products = await Product.find({
    _id: { $in: variants.map((v) => v.productId) },
    isActive: true,
  })
    .select("title slug categoryId")
    .session(session ?? null)
    .lean();

  const categories = await Category.find({
    _id: { $in: products.map((p) => p.categoryId) },
    isActive: true,
  })
    .select("_id")
    .session(session ?? null)
    .lean();

  const productById = new Map(products.map((p) => [String(p._id), p]));
  const activeCategoryIds = new Set(categories.map((c) => String(c._id)));

  const purchasable = new Map();
  for (const variant of variants) {
    const product = productById.get(String(variant.productId));
    if (!product || !activeCategoryIds.has(String(product.categoryId))) {
      continue;
    }
    purchasable.set(String(variant._id), {
      ...variant,
      productTitle: product.title,
      productSlug: product.slug,
    });
  }
  return purchasable;
};

// One variant. Returns the variant (see above) or null.
export const findPurchasableVariant = async (variantId) => {
  const found = await findPurchasableVariants([variantId]);
  return found.get(String(variantId)) ?? null;
};

export const findVariantDisplayDetails = async (
  variantIds,
  { session } = {},
) => {
  const variants = await Variant.find({ _id: { $in: variantIds } })
    .select("productId sku size color")
    .session(session ?? null)
    .lean();

  const products = await Product.find({
    _id: { $in: variants.map((v) => v.productId) },
  })
    .select("title slug")
    .session(session ?? null)
    .lean();

  const productById = new Map(products.map((p) => [String(p._id), p]));

  return new Map(
    variants.map((variant) => {
      const product = productById.get(String(variant.productId));
      return [
        String(variant._id),
        {
          sku: variant.sku,
          size: variant.size ?? null,
          color: variant.color ?? null,
          productTitle: product?.title ?? null,
          productSlug: product?.slug ?? null,
        },
      ];
    }),
  );
};
