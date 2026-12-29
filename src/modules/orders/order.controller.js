import { sendSuccess } from "../../common/utils/response.js";
import { createOrder } from "./order.service.js";

export const createOrderController = async (req, res) => {
  const order = await createOrder(req.user.id, req.validated.body);

  sendSuccess(res, { statusCode: 201, data: { order } });
};
