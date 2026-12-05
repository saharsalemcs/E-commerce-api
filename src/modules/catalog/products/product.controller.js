import { sendSuccess } from "../../../common/utils/response.js";
import { createProduct } from "./product.service.js";

export const createProductController = async (req, res) => {
  const { product, variants } = await createProduct(
    { id: req.user.id, role: req.user.role },
    req.validated.body,
  );

  sendSuccess(res, { statusCode: 201, data: { product, variants } });
};
