import { sendSuccess } from "../../common/utils/response.js";
import * as orderService from "./order.service.js";
import { CUSTOMER_CANCELLABLE_STATUSES } from "./orderConstants.js";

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

export const cancelMyOrderController = async (req, res) => {
  const order = await orderService.cancelOrder({
    orderId: req.validated.params.id,
    actor: { id: req.user.id, role: req.user.role },
    allowedStatuses: CUSTOMER_CANCELLABLE_STATUSES,
    ownerId: req.user.id,
    reason: req.validated.body.reason,
  });

  sendSuccess(res, { data: { order } });
};

export const listOrdersController = async (req, res) => {
  const { orders, meta } = await orderService.listOrders(req.validated.query);
  sendSuccess(res, { data: { orders }, meta });
};

export const getOrderController = async (req, res) => {
  const order = await orderService.getOrderForStaff(req.validated.params.id);
  sendSuccess(res, { data: { order } });
};
