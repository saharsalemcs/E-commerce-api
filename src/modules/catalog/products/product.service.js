import mongoose from "mongoose";
import { Product } from "./product.model.js";
import { Variant } from "../variants/variant.model.js";
import {
  assertCategoryIsActive,
  findActiveCategoryIds,
} from "../categories/category.service.js";
import { recordAudit } from "../../audit/audit.service.js";
import {
  AUDIT_ACTIONS,
  AUDIT_ENTITY_TYPES,
} from "../../../common/constants/audit.js";
import AppError from "../../../common/errors/AppError.js";
import { paginate } from "../../../common/utils/pagination.js";

export const createProduct = async (actor, body) => {
  const { title, description, categoryId, images, attributes, variants } = body;

  // Before the transaction: a wrong category replies without opening the transaction.
  await assertCategoryIsActive(categoryId, "body.categoryId");

  return mongoose.connection.transaction(async (session) => {
    // create() needs an ARRAY to accept { session }.
    const [product] = await Product.create(
      [
        {
          title,
          description,
          categoryId,
          images,
          attributes,
        },
      ],
      { session },
    );

    const createdVariants = await Variant.create(
      variants.map(({ sku, size, color, price }) => ({
        productId: product._id,
        sku,
        size,
        color,
        price,
      })),
      { session, ordered: true },
    );

    await recordAudit(
      {
        actor: { id: actor.id, role: actor.role },
        action: AUDIT_ACTIONS.PRODUCT_CREATED,
        entityType: AUDIT_ENTITY_TYPES.PRODUCT,
        entityId: product._id,
        changes: {
          title: { before: null, after: product.title },
          slug: { before: null, after: product.slug },
          categoryId: { before: null, after: product.categoryId },
          variants: {
            before: null,
            after: createdVariants.map((v) => ({ sku: v.sku, price: v.price })),
          },
        },
      },
      { session },
    );

    return { product, variants: createdVariants };
  });
};

export const updateProduct = async (productId, updates) => {
  const { title, description, categoryId, images, attributes, isActive } =
    updates;

  if (categoryId !== undefined)
    await assertCategoryIsActive(categoryId, "body.categoryId");

  const $set = {};
  if (categoryId !== undefined) $set.categoryId = categoryId;
  if (title !== undefined) $set.title = title;
  if (description !== undefined) $set.description = description;
  if (images !== undefined) $set.images = images;
  if (attributes !== undefined) $set.attributes = attributes;
  if (isActive !== undefined) $set.isActive = isActive;

  const product = await Product.findByIdAndUpdate(
    productId,
    { $set },
    {
      returnDocument: "after",
      runValidators: true,
    },
  );

  if (!product) {
    throw new AppError("Product not found", 404);
  }

  return product;
};

export const deactivateProduct = async (productId) => {
  return updateProduct(productId, { isActive: false });
};

const CARD_FIELDS = "title slug images -_id";

export const listPublicProducts = async ({ category, page, limit }) => {
  const categoryIds = await findActiveCategoryIds(category);

  const { items, meta } = await paginate(Product, {
    filter: { isActive: true, categoryId: { $in: categoryIds } },
    select: CARD_FIELDS,
    page,
    limit,
  });

  const products = items.map(({ title, slug, images }) => ({
    title,
    slug,
    images: images?.[0] ?? null,
  }));

  return { products, meta };
};
