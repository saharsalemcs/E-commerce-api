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
