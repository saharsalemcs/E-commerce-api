import { Router } from "express";
import { listPublicProductsController } from "./product.controller.js";
import { listProductsQuerySchema } from "./product.validation.js";
import { validate } from "../../../common/middlewares/validate.js";

const productRouter = Router();
productRouter.get(
  "/",
  validate({ query: listProductsQuerySchema }),
  listPublicProductsController,
);

export default productRouter;
