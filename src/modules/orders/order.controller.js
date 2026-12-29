import { sendSuccess } from "../../common/utils/response.js";
import * as orderService from "./order.service.js";
export const createOrderController = async (req, res) => {
  const order = await orderService.createOrder(req.user.id, req.validated.body);

  sendSuccess(res, { statusCode: 201, data: { order } });
};

export const listMyOrdersController = async (req, res) => {
  const { orders, meta } = await orderService.listMyOrders(
    req.user.id,
    req.validated.query,
  );

  sendSuccess(res, { data: { orders }, meta });
};

export const getMyOrderController = async (req, res) => {
  const order = await orderService.getMyOrder(
    req.user.id,
    req.validated.params.id,
  );

  sendSuccess(res, { data: { order } });
};
