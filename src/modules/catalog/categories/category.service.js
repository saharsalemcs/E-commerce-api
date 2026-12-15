import AppError from "../../../common/errors/AppError.js";
import { paginate } from "../../../common/utils/pagination.js";
import { Category } from "./category.model.js";

export const createCategory = ({ name, description, isActive }) =>
  Category.create({ name, description, isActive });

export const updateCategory = async (categoryId, updates) => {
  const { name, description, isActive } = updates;

  const $set = {};
  if (name !== undefined) $set.name = name;
  if (description !== undefined) $set.description = description;
  if (isActive !== undefined) $set.isActive = isActive;

  const category = await Category.findByIdAndUpdate(
    categoryId,
    { $set },
    {
      returnDocument: "after",
      runValidators: true,
    },
  );

  if (!category) {
    throw new AppError("Category not found", 404);
  }

  return category;
};

export const deactivateCategory = async (categoryId) =>
  updateCategory(categoryId, { isActive: false });

const PUBLIC_FIELDS = "name slug description -_id";

export const listActiveCategories = async ({ limit, page }) => {
  const { items, meta } = await paginate(Category, {
    filter: { isActive: true },
    select: PUBLIC_FIELDS,
    page,
    limit,
  });

  return { categories: items, meta };
};

export const getActiveCategoryBySlug = async (slug) => {
  const category = await Category.findOne(
    { slug, isActive: true },
    PUBLIC_FIELDS,
  );

  if (!category) throw new AppError("Category not found", 404);

  return category;
};

// `field` is where the category id sits in the CALLER's request (for example
// "body.categoryId"), so this function does not need to know any request shape.
export const assertCategoryIsActive = async (categoryId, field) => {
  const category = await Category.findById(categoryId).select("isActive");

  if (!category) {
    throw new AppError("Category does not exist", 400, [
      { field, message: "Category does not exist" },
    ]);
  }
  if (!category.isActive) {
    throw new AppError("Category is not active", 400, [
      { field, message: "Category is not active" },
    ]);
  }
};

export const findActiveCategoryIds = async (slug) => {
  const filter = slug ? { isActive: true, slug } : { isActive: true };

  return Category.find(filter).distinct("_id");
};
