import mongoose from "mongoose";
import validator from "validator";
import { ROLES } from "../../common/constants/roles.js";
import { EGYPT_PHONE_REGEX } from "../../common/validators/common.js";
import { addressSchema } from "./addresses/address.schema.js";

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      minLength: [2, "Name must be at least 2 characters"],
      maxLength: 40,
    },
    email: {
      type: String,
      required: [true, "Please provide your email!"],
      trim: true,
      unique: true,
      lowercase: true,
      validate: [validator.isEmail, "Please provide a valid email!"],
    },
    phone: {
      type: String,
      required: [true, "Please provide your phone number!"],
      trim: true,
      match: [
        EGYPT_PHONE_REGEX,
        "Please provide a valid egyptian phone number!",
      ],
    },
    passwordHash: {
      type: String,
      required: true,
      select: false,
    },
    role: {
      type: String,
      required: true,
      enum: {
        values: Object.values(ROLES),
        message: "Role is not allowed: {VALUE}",
      },
      default: ROLES.CUSTOMER,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    passwordChangedAt: {
      type: Date,
    },
    passwordResetTokenHash: {
      type: String,
      select: false,
    },
    passwordResetExpiresAt: {
      type: Date,
      select: false,
    },
    addresses: {
      type: [addressSchema],
      select: false,
    },
    // Internal field with no business meaning. A transaction that changes a
    // role or status writes a new value here to "lock" the acting admin
    // (see user.service.js). It is never returned to clients.
    adminLock: {
      type: mongoose.Schema.Types.ObjectId,
      select: false,
    },
  },
  { timestamps: true },
);

// Supports finding admins and filtering the user list by role (P2-T05).
userSchema.index({ role: 1, isActive: 1 });

userSchema.set("toJSON", {
  transform: (_doc, ret) => {
    delete ret.passwordHash;
    delete ret.passwordResetTokenHash;
    delete ret.passwordResetExpiresAt;
    delete ret.addresses;
    delete ret.__v;
    return ret;
  },
});

export const User = mongoose.model("User", userSchema);
