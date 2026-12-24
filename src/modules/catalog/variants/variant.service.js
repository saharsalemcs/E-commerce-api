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

export const findPurchasableVariants = async (variantIds) => {
  const variants = await Variant.find({
    _id: { $in: variantIds },
    isActive: true,
  })
    .select("productId sku size color price stock")
    .lean();

  const products = await Product.find({
    _id: { $in: variants.map((v) => v.productId) },
    isActive: true,
  })
    .select("title slug categoryId")
    .lean();

  const categories = await Category.find({
    _id: { $in: products.map((p) => p.categoryId) },
    isActive: true,
  })
    .select("_id")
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

// For DISPLAY only: the name, SKU, size and color of variants, whether they
// can be bought or not (no isActive filter). It never decides if a variant can
// be bought: that rule stays in findPurchasableVariants. The cart calls this
// only for lines that can no longer be bought, so the customer can tell what
// was removed from the shop.
// Returns a Map: variantId (string) -> { sku, size, color, productTitle,
// productSlug }. An id that does not exist at all is missing from the Map.
export const findVariantDisplayDetails = async (variantIds) => {
  const variants = await Variant.find({ _id: { $in: variantIds } })
    .select("productId sku size color")
    .lean();

  const products = await Product.find({
    _id: { $in: variants.map((v) => v.productId) },
  })
    .select("title slug")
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
