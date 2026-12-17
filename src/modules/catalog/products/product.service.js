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
import { paginateAggregate } from "../../../common/utils/pagination.js";
import { Category } from "../categories/category.model.js";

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

const PRODUCT_NOT_FOUND = "Product not found";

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
    throw new AppError(PRODUCT_NOT_FOUND, 404);
  }

  return product;
};

export const deactivateProduct = async (productId) => {
  return updateProduct(productId, { isActive: false });
};

const SORTS = {
  newest: { createdAt: -1, _id: -1 },
  price_asc: { priceMin: 1, _id: 1 },
  price_desc: { priceMin: -1, _id: -1 },
  relevance: { score: -1, _id: -1 },
};

const CARD_PROJECTION = {
  _id: 0,
  title: 1,
  slug: 1,
  image: { $ifNull: [{ $arrayElemAt: ["$images", 0] }, null] },
  priceMin: 1,
  priceMax: 1,
  inStock: 1,
};

export const listPublicProducts = async ({
  q,
  category,
  minPrice,
  maxPrice,
  inStock,
  sort,
  page,
  limit,
}) => {
  const categoryIds = await findActiveCategoryIds(category);

  const postFilter = {};
  if (minPrice !== undefined || maxPrice !== undefined) {
    postFilter.priceMin = {
      ...(minPrice !== undefined && { $gte: minPrice }),
      ...(maxPrice !== undefined && { $lte: maxPrice }),
    };
  }
  if (inStock !== undefined) postFilter.inStock = inStock;

  const stages = [
    {
      $match: {
        ...(q !== undefined && { $text: { $search: q } }),
        isActive: true,
        categoryId: { $in: categoryIds },
      },
    },
    ...(sort === "relevance"
      ? [{ $addFields: { score: { $meta: "textScore" } } }]
      : []),
    {
      $lookup: {
        from: Variant.collection.name,
        let: { productId: "$_id" },
        pipeline: [
          {
            $match: {
              $expr: { $eq: ["$productId", "$$productId"] },
              isActive: true,
            },
          },
          {
            $group: {
              _id: null,
              priceMin: { $min: "$price" },
              priceMax: { $max: "$price" },
              maxStock: { $max: "$stock" },
            },
          },
        ],
        as: "variantStats",
      },
    },

    { $unwind: "$variantStats" },
    {
      $addFields: {
        priceMin: "$variantStats.priceMin",
        priceMax: "$variantStats.priceMax",
        inStock: { $gt: ["$variantStats.maxStock", 0] },
      },
    },
    ...(Object.keys(postFilter).length > 0 ? [{ $match: postFilter }] : []),
  ];

  const { items, meta } = await paginateAggregate(Product, {
    stages,
    sort: SORTS[sort],
    project: CARD_PROJECTION,
    page,
    limit,
  });

  return { products: items, meta };
};

export const getPublicProduct = async (slug) => {
  const product = await Product.findOne({ slug, isActive: true })
    .populate({ path: "categoryId", select: "name slug isActive" })
    .lean();

  if (!product || !product.categoryId?.isActive)
    throw new AppError(PRODUCT_NOT_FOUND, 404);

  const variants = await Variant.find({
    productId: product._id,
    isActive: true,
  })
    .select("size color price stock")
    .sort({ createdAt: 1, _id: 1 })
    .lean();

  // no active variant = hidden
  if (variants.length === 0) {
    throw new AppError(PRODUCT_NOT_FOUND, 404);
  }

  return {
    title: product.title,
    slug: product.slug,
    description: product.description,
    images: product.images,
    attributes: product.attributes,
    category: { name: product.categoryId.name, slug: product.categoryId.slug },
    variants: variants.map((v) => ({
      id: v._id, // the cart (Phase 4) adds a variant by this id
      size: v.size ?? null,
      color: v.color ?? null,
      price: v.price,
      inStock: v.stock > 0, //  never say the real number
    })),
  };
};

// Lean object -> API shape: `_id` becomes `id`, `__v` is dropped.
const toAdminShape = ({ _id, __v, ...rest }) => ({ id: _id, ...rest });

export const listAdminProducts = async (query) => {
  const { isActive, categoryId, ...pagination } = query;

  const match = {};
  if (isActive !== undefined) match.isActive = isActive;
  if (categoryId !== undefined)
    match.categoryId = new mongoose.Types.ObjectId(categoryId);

  const stages = [
    { $match: match },
    {
      $lookup: {
        from: Variant.collection.name,
        localField: "_id",
        foreignField: "productId",
        as: "variants",
      },
    },
    {
      $lookup: {
        from: Category.collection.name,
        localField: "categoryId",
        foreignField: "_id",
        as: "category",
      },
    },
    { $unwind: { path: "$category", preserveNullAndEmptyArrays: true } },
    {
      $addFields: {
        variantCount: { $size: "$variants" },
        activeVariantCount: {
          $size: {
            $filter: {
              input: "$variants",
              as: "v",
              cond: { $eq: ["$$v.isActive", true] },
            },
          },
        },
        totalStock: { $sum: "$variants.stock" },
        category: {
          $cond: [
            { $ifNull: ["$category._id", false] },
            {
              id: "$category._id",
              name: "$category.name",
              slug: "$category.slug",
              isActive: "$category.isActive",
            },
            null,
          ],
        },
      },
    },
    { $project: { variants: 0 } },
  ];

  const { items, meta } = await paginateAggregate(Product, {
    stages,
    ...pagination,
  });

  return {
    meta,
    products: items.map(toAdminShape),
  };
};

export const getAdminProduct = async (id) => {
  const product = await Product.findById(id).lean();

  if (!product) throw new AppError(PRODUCT_NOT_FOUND, 404);

  // Not populate: it would overwrite categoryId, and the raw id is lost when
  // the category is missing. A missing category is data for staff, not a 404.
  const [category, variants] = await Promise.all([
    Category.findById(product.categoryId).select("name slug isActive").lean(),
    Variant.find({ productId: id }).sort({ createdAt: 1, _id: 1 }).lean(),
  ]);

  return {
    product: {
      ...toAdminShape(product),
      category: category
        ? {
            id: category._id,
            name: category.name,
            slug: category.slug,
            isActive: category.isActive,
          }
        : null,
    },
    variants: variants.map(toAdminShape),
  };
};
