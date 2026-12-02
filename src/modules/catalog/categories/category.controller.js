import * as categoryService from "./category.service.js";
import { sendSuccess } from "../../../common/utils/response.js";

export const createCategoryController = async (req, res) => {
  const category = await categoryService.createCategory(req.validated.body);

  sendSuccess(res, { statusCode: 201, data: { category } });
};
