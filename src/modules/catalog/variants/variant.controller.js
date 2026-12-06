import { sendSuccess } from "../../../common/utils/response.js";
import * as variantService from "./variant.service.js";

export const createVariantController = async (req, res) => {
  const variant = await variantService.createVariant(
    req.validated.params.id,
    req.validated.body,
  );

  sendSuccess(res, { statusCode: 201, data: { variant } });
};
