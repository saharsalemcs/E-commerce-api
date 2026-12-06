import AppError from "../../../common/errors/AppError.js";
import { Product } from "../products/product.model.js";
import { MAX_VARIANTS_PER_PRODUCT, Variant } from "./variant.model.js";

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
