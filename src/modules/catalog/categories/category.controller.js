import * as categoryService from "./category.service.js";
import { sendSuccess } from "../../../common/utils/response.js";

export const createCategoryController = async (req, res) => {
  const category = await categoryService.createCategory(req.validated.body);

  sendSuccess(res, { statusCode: 201, data: { category } });
};

export const updateCategoryController = async (req, res) => {
  const category = await categoryService.updateCategory(
    req.validated.params.id,
    req.validated.body,
  );

  sendSuccess(res, { data: { category } });
};

export const deactivateCategoryController = async (req, res) => {
  await categoryService.deactivateCategory(req.validated.params.id);
  res.status(204).end();
};

export const listActiveCategoriesController = async (req, res) => {
  const { categories, meta } = await categoryService.listActiveCategories(
    req.validated.query,
  );

  sendSuccess(res, { data: { categories }, meta });
};

export const getActiveCategoryBySlugController = async (req, res) => {
  const category = await categoryService.getActiveCategoryBySlug(
    req.validated.params.slug,
  );

  sendSuccess(res, { data: { category } });
};
