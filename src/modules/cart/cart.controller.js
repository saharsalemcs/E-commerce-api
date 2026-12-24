import * as cartService from "./cart.service.js";
import { sendSuccess } from "../../common/utils/response.js";

export const addCartItemController = async (req, res) => {
  const { item, cartItemCount } = await cartService.addCartItem(
    req.user,
    req.validated.body,
  );

  sendSuccess(res, { data: { item, cartItemCount } });
};

export const getCartController = async (req, res) => {
  const cart = await cartService.getCart(req.user.id);

  sendSuccess(res, { data: { cart } });
};
