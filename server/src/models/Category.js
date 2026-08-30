import mongoose from "mongoose";
import {
  AGE_GROUP_VALUES,
  CATEGORY_TYPES,
  GENDER_VALUES,
} from "../constants/categoryConstants.js";

const { Schema, model } = mongoose;

function createSlug(value = "") {
  return value
    .toString()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLowerCase()
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function normalizePath(value = "") {
  const pathParts = value
    .split("/")
    .filter(Boolean)
    .map((part) => createSlug(part));

  return `/${pathParts.join("/")}`;
}

const categorySchema = new Schema(
  {
    name: {
      type: String,
      required: [true, "Category name is required"],
      trim: true,
      maxlength: [80, "Category name cannot exceed 80 characters"],
    },

    slug: {
      type: String,
      required: [true, "Category slug is required"],
      trim: true,
      lowercase: true,
      match: [
        /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
        "Category slug contains invalid characters",
      ],
    },

    path: {
      type: String,
      required: [true, "Category path is required"],
      trim: true,
      lowercase: true,
    },

    type: {
      type: String,
      required: [true, "Category type is required"],
      enum: {
        values: CATEGORY_TYPES,
        message: "{VALUE} is not a valid category type",
      },
      index: true,
    },

    parent: {
      type: Schema.Types.ObjectId,
      ref: "Category",
      default: null,
      index: true,
    },

    description: {
      type: String,
      trim: true,
      maxlength: [
        500,
        "Category description cannot exceed 500 characters",
      ],
      default: "",
    },

    audience: {
      genders: [
        {
          type: String,
          enum: GENDER_VALUES,
        },
      ],

      ageGroups: [
        {
          type: String,
          enum: AGE_GROUP_VALUES,
        },
      ],
    },

    image: {
      url: {
        type: String,
        trim: true,
        default: "",
      },

      alt: {
        type: String,
        trim: true,
        default: "",
      },
    },

    displayOrder: {
      type: Number,
      min: [0, "Display order cannot be negative"],
      default: 0,
    },

    isActive: {
      type: Boolean,
      default: true,
      index: true,
    },

    isFeatured: {
      type: Boolean,
      default: false,
    },

    seo: {
      title: {
        type: String,
        trim: true,
        maxlength: 70,
        default: "",
      },

      description: {
        type: String,
        trim: true,
        maxlength: 170,
        default: "",
      },
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

categorySchema.pre("validate", function normalizeCategoryFields() {
  this.slug = createSlug(this.slug || this.name);

  if (this.path) {
    this.path = normalizePath(this.path);
  }

  if (this.image && !this.image.alt) {
    this.image.alt = this.name;
  }
});

categorySchema.index(
  { path: 1 },
  {
    unique: true,
  }
);

categorySchema.index(
  { parent: 1, slug: 1 },
  {
    unique: true,
  }
);

categorySchema.index({
  type: 1,
  isActive: 1,
  displayOrder: 1,
});

categorySchema.index({
  parent: 1,
  isActive: 1,
  displayOrder: 1,
});

const Category = model("Category", categorySchema);

export default Category;