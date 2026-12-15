import { sendSuccess } from "../../../common/utils/response.js";
import * as variantService from "./variant.service.js";

export const createVariantController = async (req, res) => {
  const variant = await variantService.createVariant(
    req.validated.params.id,
    req.validated.body,
  );

  sendSuccess(res, { statusCode: 201, data: { variant } });
};

export const updateVariantController = async (req, res) => {
  const variant = await variantService.updateVariant(
    { id: req.user.id, role: req.user.role },
    req.validated.params.id,
    req.validated.params.variantId,
    req.validated.body,
  );

  sendSuccess(res, { data: { variant } });
};
