import { Router } from "express";
import {
  getPublicProductController,
  listPublicProductsController,
} from "./product.controller.js";
import {
  listProductsQuerySchema,
  productSlugParamSchema,
} from "./product.validation.js";
import { validate } from "../../../common/middlewares/validate.js";

const productRouter = Router();
productRouter.get(
  "/",
  validate({ query: listProductsQuerySchema }),
  listPublicProductsController,
);

productRouter.get(
  "/:slug",
  validate({ params: productSlugParamSchema }),
  getPublicProductController,
);

export default productRouter;
