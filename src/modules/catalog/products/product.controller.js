import { sendSuccess } from "../../../common/utils/response.js";
import * as productService from "./product.service.js";

export const createProductController = async (req, res) => {
  const { product, variants } = await productService.createProduct(
    { id: req.user.id, role: req.user.role },
    req.validated.body,
  );

  sendSuccess(res, { statusCode: 201, data: { product, variants } });
};

export const updateProductController = async (req, res) => {
  const product = await productService.updateProduct(
    req.validated.params.id,
    req.validated.body,
  );

  sendSuccess(res, { data: { product } });
};

export const deactivateProductController = async (req, res) => {
  await productService.deactivateProduct(req.validated.params.id);
  res.status(204).end();
};

export const listPublicProductsController = async (req, res) => {
  const { products, meta } = await productService.listPublicProducts(
    req.validated.query,
  );

  sendSuccess(res, { data: { products }, meta });
};

export const getPublicProductController = async (req, res) => {
  const product = await productService.getPublicProduct(
    req.validated.params.slug,
  );

  sendSuccess(res, { data: { product } });
};

export const listAdminProductsController = async (req, res) => {
  const { products, meta } = await productService.listAdminProducts(
    req.validated.query,
  );

  sendSuccess(res, { data: { products }, meta });
};

export const getAdminProductController = async (req, res) => {
  const { product, variants } = await productService.getAdminProduct(
    req.validated.params.id,
  );

  sendSuccess(res, { data: { product, variants } });
};
