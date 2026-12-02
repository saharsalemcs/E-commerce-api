import { z } from "zod";
import {
  objectIdSchema,
  personNameSchema,
  phoneSchema,
} from "../../../common/validators/common.js";
import { GOVERNORATES } from "../../../common/constants/governorates.js";

const text = (min, max) => z.string().trim().min(min).max(max);

export const createAddressBodySchema = z.strictObject({
  label: text(1, 30),
  recipientName: personNameSchema,
  phone: phoneSchema,
  governorate: z.enum(Object.values(GOVERNORATES)),
  city: text(1, 60),
  street: text(1, 100),
  building: text(1, 30),
  apartment: text(1, 30).optional(),
  notes: text(1, 300).optional(),
});

export const addressParamsSchema = z.object({
  addressId: objectIdSchema,
});

// `isDefault` can only be set to true. A user never "unsets" the default
// directly: choosing another address as default does that, and deleting the
// default address promotes another one
export const updateAddressBodySchema = createAddressBodySchema
  .partial()
  .extend({ isDefault: z.literal(true).optional() })
  .refine((d) => Object.keys(d).length > 0, {
    message: "Provide at least one field to update",
  });
