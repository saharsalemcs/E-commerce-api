import { Router } from "express";
import { validate } from "../../../common/middlewares/validate.js";
import { paginationQuerySchema } from "../../../common/utils/pagination.js";
import {
  getActiveCategoryBySlugController,
  listActiveCategoriesController,
} from "./category.controller.js";
import { categorySlugParamSchema } from "./category.validation.js";

const router = Router();

router.get(
  "/",
  validate({ query: paginationQuerySchema }),
  listActiveCategoriesController,
);
router.get(
  "/:slug",
  validate({ params: categorySlugParamSchema }),
  getActiveCategoryBySlugController,
);

export default router;
