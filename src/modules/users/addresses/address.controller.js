import { sendSuccess } from "../../../common/utils/response.js";
import * as addressService from "./address.service.js";

export const createAddressController = async (req, res) => {
  const address = await addressService.createAddress(
    req.user._id,
    req.validated.body,
  );

  sendSuccess(res, { statusCode: 201, data: { address } });
};

export const listAddressesController = async (req, res) => {
  const addresses = await addressService.listAddresses(req.user._id);

  sendSuccess(res, { data: { addresses } });
};

export const getAddressController = async (req, res) => {
  const address = await addressService.getUserAddress(
    req.user._id,
    req.validated.params.addressId,
  );

  sendSuccess(res, { data: { address } });
};

export const updateAddressController = async (req, res) => {
  const address = await addressService.updateAddress(
    req.user._id,
    req.validated.params.addressId,
    req.validated.body,
  );

  sendSuccess(res, { data: { address } });
};

export const deleteAddressController = async (req, res) => {
  await addressService.deleteAddress(
    req.user._id,
    req.validated.params.addressId,
  );

  // 204 No Content: success with no body.
  res.status(204).end();
};
