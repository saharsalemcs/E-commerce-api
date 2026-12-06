import mongoose from "mongoose";

export const SIZE_COLOR_MAX_LENGTH = 50;
export const SKU_MAX_LENGTH = 50;
export const MAX_VARIANTS_PER_PRODUCT = 50;

const isInteger = {
  validator: Number.isInteger,
  message: "{PATH} must be an integer",
};

const normalizeOptional = (v) => {
  if (typeof v !== "string") return v;
  const trimmed = v.trim();
  return trimmed === "" ? undefined : trimmed;
};

const variantSchema = new mongoose.Schema(
  {
    productId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Product",
      required: true,
    },
    sku: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      uppercase: true,
      immutable: true,
      maxlength: SKU_MAX_LENGTH,
    },
    size: {
      type: String,
      maxlength: SIZE_COLOR_MAX_LENGTH,
      set: normalizeOptional,
    },
    color: {
      type: String,
      maxlength: SIZE_COLOR_MAX_LENGTH,
      set: normalizeOptional,
    },
    price: {
      type: Number,
      required: true,
      min: 1,
      validate: isInteger,
    },
    stock: {
      type: Number,
      default: 0,
      min: 0,
      validate: isInteger,
    },
    initialStockSet: {
      type: Boolean,
      default: false,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  { timestamps: true },
);

variantSchema.index(
  { productId: 1, size: 1, color: 1 },
  { unique: true, collation: { locale: "en", strength: 2 } },
);

variantSchema.index({ productId: 1, isActive: 1 });

export const Variant = mongoose.model("Variant", variantSchema);
