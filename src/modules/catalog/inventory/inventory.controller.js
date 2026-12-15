import { sendSuccess } from "../../../common/utils/response.js";
import * as inventoryService from "./inventory.service.js";

export const createStockAdjustmentController = async (req, res) => {
  const variant = await inventoryService.createStockAdjustment(
    { id: req.user.id, role: req.user.role },
    req.validated.params.variantId,
    req.validated.body,
  );

  sendSuccess(res, { data: { variant } });
};
