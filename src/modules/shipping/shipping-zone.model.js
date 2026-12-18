import mongoose from "mongoose";
import { GOVERNORATES } from "../../common/constants/governorates.js";

const shippingZoneSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    governorates: {
      type: [{ type: String, enum: GOVERNORATES }],
      validate: {
        validator: (v) => v.length > 0,
        message: "At least one governorate",
      },
    },
    fee: { type: Number, required: true, min: 0, validate: Number.isInteger },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true },
);

shippingZoneSchema.index(
  { name: 1 },
  { unique: true, collation: { locale: "en", strength: 2 } },
);

shippingZoneSchema.index(
  { governorates: 1 },
  { unique: true, partialFilterExpression: { isActive: true } },
);

export const ShippingZone = mongoose.model("ShippingZone", shippingZoneSchema);
