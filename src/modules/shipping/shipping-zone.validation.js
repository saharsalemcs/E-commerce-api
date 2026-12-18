import { z } from "zod";
import { GOVERNORATES } from "../../common/constants/governorates.js";
import { paginationQuerySchema } from "../../common/utils/pagination.js";

const baseSchema = z.object({
  name: z.string().trim().min(1).max(100),
  governorates: z
    .array(z.enum(GOVERNORATES))
    .min(1)
    .refine((a) => new Set(a).size === a.length, "Duplicate governorates"),
  fee: z.number().int().min(0),
  isActive: z.boolean().optional(),
});

export const createShippingZoneSchema = baseSchema.strict();
export const updateShippingZoneSchema = baseSchema
  .partial()
  .strict()
  .refine((o) => Object.keys(o).length > 0, "At least one field is required");

export const listShippingZonesQuerySchema = paginationQuerySchema;
