import mongoose from "mongoose";
import { GOVERNORATES } from "../../../common/constants/governorates.js";
import { EGYPT_PHONE_REGEX } from "../../../common/validators/common.js";

export const addressSchema = new mongoose.Schema({
  label: { type: String, required: true, trim: true, maxLength: 30 },
  recipientName: {
    type: String,
    required: true,
    trim: true,
    minLength: 2,
    maxLength: 40,
  },
  phone: {
    type: String,
    required: true,
    trim: true,
    match: [EGYPT_PHONE_REGEX, "Please provide a valid egyptian phone number!"],
  },
  governorate: {
    type: String,
    required: true,
    enum: {
      values: Object.values(GOVERNORATES),
      message: "Governorate is not allowed: {VALUE}",
    },
  },
  city: { type: String, required: true, trim: true, maxLength: 60 },
  street: { type: String, required: true, trim: true, maxLength: 100 },
  building: { type: String, required: true, trim: true, maxLength: 30 },
  apartment: { type: String, trim: true, maxLength: 30 },
  notes: { type: String, trim: true, maxLength: 300 },
  isDefault: { type: Boolean, default: false },
});
