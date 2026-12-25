import * as couponService from "./coupon.service.js";
import { sendSuccess } from "../../common/utils/response.js";

export const createCouponController = async (req, res) => {
  const coupon = await couponService.createCoupon(
    { id: req.user.id, role: req.user.role },
    req.validated.body,
  );

  sendSuccess(res, { statusCode: 201, data: { coupon } });
};

export const getCouponController = async (req, res) => {
  const coupon = await couponService.getCoupon(req.validated.params.id);

  sendSuccess(res, { data: { coupon } });
};
