import mongoose from "mongoose";
import { generateSlug } from "../../../common/utils/slug.js";

const categorySchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, "Category name is required"],
      trim: true,
      minlength: 2,
      maxlength: 100,
    },
    description: {
      type: String,
      trim: true,
      maxlength: 500,
    },
    slug: {
      type: String,
      required: true,
      unique: true,
      // The slug is set once, on creation, and never changes when the name
      // changes, so old links keep working.
      immutable: true,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  { timestamps: true },
);

categorySchema.index(
  { name: 1 },
  { unique: true, collation: { locale: "en", strength: 2 } },
);

categorySchema.pre("validate", function () {
  if (this.isNew && this.name) {
    this.slug = generateSlug(this.name);
  }
});

export const Category = mongoose.model("Category", categorySchema);
