import express from "express";
import { authenticate } from "../../auth/auth.middleware.js";
import * as addressesController from "./address.controller.js";
import { validate } from "../../../common/middlewares/validate.js";
import {
  addressParamsSchema,
  createAddressBodySchema,
  updateAddressBodySchema,
} from "./address.validation.js";

const router = express.Router();

router.use(authenticate);

router
  .route("/")
  .get(addressesController.listAddressesController)
  .post(
    validate({ body: createAddressBodySchema }),
    addressesController.createAddressController,
  );

router
  .route("/:addressId")
  .get(
    validate({ params: addressParamsSchema }),
    addressesController.getAddressController,
  )
  .patch(
    validate({ params: addressParamsSchema, body: updateAddressBodySchema }),
    addressesController.updateAddressController,
  )
  .delete(
    validate({ params: addressParamsSchema }),
    addressesController.deleteAddressController,
  );

export default router;
