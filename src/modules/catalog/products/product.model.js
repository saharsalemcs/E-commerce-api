import mongoose from "mongoose";
import { generateSlug } from "../../../common/utils/slug.js";

export const MAX_IMAGES = 10;
export const MAX_ATTRIBUTES = 20;
export const MAX_ATTRIBUTE_NAME_LENGTH = 50;
export const MAX_ATTRIBUTE_VALUE_LENGTH = 200;
export const MAX_SEARCH_LENGTH = 100;

const attributeSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: MAX_ATTRIBUTE_NAME_LENGTH,
    },
    value: {
      type: String,
      required: true,
      trim: true,
      maxlength: MAX_ATTRIBUTE_VALUE_LENGTH,
    },
  },
  { _id: false },
);

const productSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 200,
    },
    slug: {
      type: String,
      required: true,
      unique: true,
      immutable: true,
    },
    description: {
      type: String,
      required: true,
      trim: true,
      maxlength: 5000,
    },
    categoryId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Category",
      required: true,
    },
    // URL format is validated in Zod; the schema enforces the max count.
    images: {
      type: [String],
      default: [],
      validate: {
        validator: (arr) => arr.length <= MAX_IMAGES,
        message: `images cannot exceed ${MAX_IMAGES} items`,
      },
    },
    attributes: {
      type: [attributeSchema],
      default: [],
      validate: {
        validator: (arr) => arr.length <= MAX_ATTRIBUTES,
        message: `attributes cannot exceed ${MAX_ATTRIBUTES} items`,
      },
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  { timestamps: true },
);

productSchema.index({ categoryId: 1, isActive: 1 });

productSchema.index({ title: "text" }, { default_language: "english" });

productSchema.pre("validate", function () {
  if (this.isNew && this.title) {
    this.slug = generateSlug(this.title);
  }
});

export const Product = mongoose.model("Product", productSchema);
