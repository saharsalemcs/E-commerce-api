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

export const listCouponsController = async (req, res) => {
  const { coupons, meta } = await couponService.listCoupons(
    req.validated.query,
  );

  sendSuccess(res, { data: { coupons }, meta });
};

export const updateCouponController = async (req, res) => {
  const coupon = await couponService.updateCoupon(
    { id: req.user.id, role: req.user.role },
    req.validated.params.id,
    req.validated.body,
  );

  sendSuccess(res, { data: { coupon } });
};

export const deactivateCouponController = async (req, res) => {
  await couponService.deactivateCoupon(
    { id: req.user.id, role: req.user.role },
    req.validated.params.id,
  );
  res.status(204).send();
};
