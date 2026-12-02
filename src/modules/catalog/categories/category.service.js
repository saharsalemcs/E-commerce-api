import { Category } from "./category.model.js";

export const createCategory = ({ name, description, isActive }) =>
  Category.create({ name, description, isActive });
