import AppError from "../../../common/errors/AppError.js";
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
