import * as cartService from "./cart.service.js";
import { sendSuccess } from "../../common/utils/response.js";

export const addCartItemController = async (req, res) => {
  const { item, cartItemCount } = await cartService.addCartItem(
    req.user,
    req.validated.body,
  );

  sendSuccess(res, { data: { item, cartItemCount } });
};
