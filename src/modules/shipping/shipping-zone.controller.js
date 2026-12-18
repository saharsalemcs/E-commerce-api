import { sendSuccess } from "../../common/utils/response.js";
import * as shippingService from "./shipping-zone.service.js";

export const listShippingZonesController = async (req, res) => {
  const { shippingZones, meta } = await shippingService.listShippingZones(
    req.validated.query,
  );

  sendSuccess(res, { data: { shippingZones }, meta });
};

export const getShippingZoneController = async (req, res) => {
  const { shippingZone } = await shippingService.getShippingZone(
    req.validated.params.id,
  );

  sendSuccess(res, { data: { shippingZone } });
};

export const createShippingZoneController = async (req, res) => {
  const { shippingZone } = await shippingService.createShippingZone(
    { id: req.user.id, role: req.user.role },
    req.validated.body,
  );

  sendSuccess(res, { statusCode: 201, data: { shippingZone } });
};

export const updateShippingZoneController = async (req, res) => {
  const shippingZone = await shippingService.updateShippingZone(
    { id: req.user.id, role: req.user.role },
    req.validated.params.id,
    req.validated.body,
  );

  sendSuccess(res, { data: { shippingZone } });
};

export const deactivateShippingZoneController = async (req, res) => {
  await shippingService.deactivateShippingZone(
    { id: req.user.id, role: req.user.role },
    req.validated.params.id,
  );

  res.status(204).end();
};
