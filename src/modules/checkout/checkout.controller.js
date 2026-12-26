import { buildQuote } from "../pricing/pricing.service.js";
import { sendSuccess } from "../../common/utils/response.js";

export const quoteController = async (req, res) => {
  const quote = await buildQuote(
    req.user.id,
    req.validated.body.addressId,
    req.validated.body.couponCode,
  );

  sendSuccess(res, { data: { quote } });
};
