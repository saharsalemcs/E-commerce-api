import * as cartService from "./cart.service.js";
import { sendSuccess } from "../../common/utils/response.js";

export const addCartItemController = async (req, res) => {
  const { item, cartItemCount } = await cartService.addCartItem(
    req.user.id,
    req.validated.body,
  );

  sendSuccess(res, { data: { item, cartItemCount } });
};

export const getCartController = async (req, res) => {
  const cart = await cartService.getCart(req.user.id);

  sendSuccess(res, { data: { cart } });
};

export const updateCartItemController = async (req, res) => {
  const { item, cartItemCount } = await cartService.updateCartItemQuantity(
    req.user.id,
    req.validated.params.variantId,
    req.validated.body.quantity,
  );

  sendSuccess(res, { data: { item, cartItemCount } });
};

export const removeCartItemController = async (req, res) => {
  await cartService.removeCartItem(req.user.id, req.validated.params.variantId);
  res.status(204).end();
};

export const clearCartController = async (req, res) => {
  await cartService.clearCart(req.user.id);
  res.status(204).end();
};
