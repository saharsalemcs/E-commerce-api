import mongoose from "mongoose";
import { Product } from "./product.model.js";
import { Variant } from "../variants/variant.model.js";
import { assertCategoryIsActive } from "../categories/category.service.js";
import { recordAudit } from "../../audit/audit.service.js";
import {
  AUDIT_ACTIONS,
  AUDIT_ENTITY_TYPES,
} from "../../../common/constants/audit.js";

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
