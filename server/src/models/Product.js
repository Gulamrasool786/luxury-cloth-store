import mongoose from "mongoose";
import "./ProductVariant.js";
import {
  MEDIA_TYPES,
  PRODUCT_AGE_GROUPS,
  PRODUCT_GENDERS,
  PRODUCT_STATUS,
} from "../constants/productConstants.js";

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

const mediaSchema = new Schema(
  {
    type: {
      type: String,
      enum: MEDIA_TYPES,
      default: "image",
    },

    url: {
      type: String,
      required: [true, "Media URL is required"],
      trim: true,
    },

    publicId: {
      type: String,
      trim: true,
      default: "",
    },

    alt: {
      type: String,
      trim: true,
      default: "",
    },

    displayOrder: {
      type: Number,
      min: [0, "Display order cannot be negative"],
      default: 0,
    },

    isPrimary: {
      type: Boolean,
      default: false,
    },
  },
  {
    _id: false,
  }
);

const productSchema = new Schema(
  {
    name: {
      type: String,
      required: [true, "Product name is required"],
      trim: true,
      maxlength: [
        150,
        "Product name cannot exceed 150 characters",
      ],
    },

    slug: {
      type: String,
      required: [true, "Product slug is required"],
      unique: true,
      lowercase: true,
      trim: true,
      match: [
        /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
        "Product slug contains invalid characters",
      ],
    },

    shortDescription: {
      type: String,
      required: [
        true,
        "Product short description is required",
      ],
      trim: true,
      maxlength: [
        250,
        "Short description cannot exceed 250 characters",
      ],
    },

    description: {
      type: String,
      required: [
        true,
        "Product description is required",
      ],
      trim: true,
      maxlength: [
        5000,
        "Product description cannot exceed 5000 characters",
      ],
    },

    brand: {
      name: {
        type: String,
        required: [true, "Brand name is required"],
        trim: true,
        maxlength: [
          100,
          "Brand name cannot exceed 100 characters",
        ],
      },

      slug: {
        type: String,
        trim: true,
        lowercase: true,
        default: "",
      },
    },

    fashionCollection: {
      name: {
        type: String,
        trim: true,
        maxlength: [
          120,
          "Collection name cannot exceed 120 characters",
        ],
        default: "",
      },

      slug: {
        type: String,
        trim: true,
        lowercase: true,
        default: "",
      },
    },

    genders: [
      {
        type: String,
        enum: {
          values: PRODUCT_GENDERS,
          message: "{VALUE} is not a valid product gender",
        },
      },
    ],

    ageGroups: [
      {
        type: String,
        enum: {
          values: PRODUCT_AGE_GROUPS,
          message: "{VALUE} is not a valid age group",
        },
      },
    ],

    categories: [
      {
        type: Schema.Types.ObjectId,
        ref: "Category",
      },
    ],

    primaryCategory: {
      type: Schema.Types.ObjectId,
      ref: "Category",
      required: [true, "Primary category is required"],
    },

    occasions: [
      {
        type: String,
        trim: true,
        lowercase: true,
      },
    ],

    fabrics: [
      {
        type: String,
        trim: true,
        lowercase: true,
      },
    ],

    tags: [
      {
        type: String,
        trim: true,
        lowercase: true,
      },
    ],

    fit: {
      type: String,
      trim: true,
      maxlength: [
        100,
        "Fit cannot exceed 100 characters",
      ],
      default: "",
    },

    pattern: {
      type: String,
      trim: true,
      maxlength: [
        100,
        "Pattern cannot exceed 100 characters",
      ],
      default: "",
    },

    details: {
      neckline: {
        type: String,
        trim: true,
        default: "",
      },

      sleeveLength: {
        type: String,
        trim: true,
        default: "",
      },

      closure: {
        type: String,
        trim: true,
        default: "",
      },

      countryOfOrigin: {
        type: String,
        trim: true,
        default: "India",
      },
    },

    careInstructions: [
      {
        type: String,
        trim: true,
      },
    ],

    media: {
      type: [mediaSchema],
      default: [],
    },

    pricing: {
      minPrice: {
        type: Number,
        min: [0, "Minimum price cannot be negative"],
        default: 0,
      },

      maxPrice: {
        type: Number,
        min: [0, "Maximum price cannot be negative"],
        default: 0,
      },

      compareAtPrice: {
        type: Number,
        min: [
          0,
          "Comparison price cannot be negative",
        ],
        default: 0,
      },

      hasSale: {
        type: Boolean,
        default: false,
      },

      currency: {
        type: String,
        trim: true,
        uppercase: true,
        default: "INR",
      },
    },

    inventory: {
      totalStock: {
        type: Number,
        min: [0, "Total stock cannot be negative"],
        default: 0,
      },

      availableStock: {
        type: Number,
        min: [
          0,
          "Available stock cannot be negative",
        ],
        default: 0,
      },

      variantCount: {
        type: Number,
        min: [
          0,
          "Variant count cannot be negative",
        ],
        default: 0,
      },
    },

    ratings: {
      average: {
        type: Number,
        min: [0, "Rating cannot be below zero"],
        max: [5, "Rating cannot exceed five"],
        default: 0,
      },

      count: {
        type: Number,
        min: [
          0,
          "Rating count cannot be negative",
        ],
        default: 0,
      },
    },

    status: {
      type: String,
      enum: {
        values: PRODUCT_STATUS,
        message: "{VALUE} is not a valid product status",
      },
      default: "draft",
      index: true,
    },

    isFeatured: {
      type: Boolean,
      default: false,
      index: true,
    },

    isNewArrival: {
      type: Boolean,
      default: false,
    },

    isBestSeller: {
      type: Boolean,
      default: false,
    },

    isLimitedEdition: {
      type: Boolean,
      default: false,
    },

    publishedAt: {
      type: Date,
      default: null,
    },

    seo: {
      title: {
        type: String,
        trim: true,
        maxlength: [
          70,
          "SEO title cannot exceed 70 characters",
        ],
        default: "",
      },

      description: {
        type: String,
        trim: true,
        maxlength: [
          170,
          "SEO description cannot exceed 170 characters",
        ],
        default: "",
      },
    },
  },
  {
    timestamps: true,
    versionKey: false,

    toJSON: {
      virtuals: true,
    },

    toObject: {
      virtuals: true,
    },
  }
);

productSchema.pre(
  "validate",
  function normalizeProduct() {
    this.slug = createSlug(
      this.slug || this.name
    );

    if (this.brand?.name) {
      this.brand.slug = createSlug(
        this.brand.slug || this.brand.name
      );
    }

    if (this.fashionCollection?.name) {
      this.fashionCollection.slug =
        createSlug(
          this.fashionCollection.slug ||
          this.fashionCollection.name
        );
    }

    if (Array.isArray(this.genders)) {
      this.genders = [
        ...new Set(
          this.genders.map((gender) =>
            gender.trim().toLowerCase()
          )
        ),
      ];
    }

    if (Array.isArray(this.ageGroups)) {
      this.ageGroups = [
        ...new Set(
          this.ageGroups.map((ageGroup) =>
            ageGroup.trim().toLowerCase()
          )
        ),
      ];
    }

    if (Array.isArray(this.occasions)) {
      this.occasions = [
        ...new Set(
          this.occasions
            .map((occasion) =>
              occasion.trim().toLowerCase()
            )
            .filter(Boolean)
        ),
      ];
    }

    if (Array.isArray(this.fabrics)) {
      this.fabrics = [
        ...new Set(
          this.fabrics
            .map((fabric) =>
              fabric.trim().toLowerCase()
            )
            .filter(Boolean)
        ),
      ];
    }

    if (Array.isArray(this.tags)) {
      this.tags = [
        ...new Set(
          this.tags
            .map((tag) =>
              tag.trim().toLowerCase()
            )
            .filter(Boolean)
        ),
      ];
    }

    if (Array.isArray(this.media)) {
      this.media = this.media.map(
        (item, index) => ({
          ...item,
          alt: item.alt || this.name,
          displayOrder:
            item.displayOrder ?? index,
        })
      );

      const primaryMediaItems =
        this.media.filter(
          (item) => item.isPrimary
        );

      if (
        this.media.length > 0 &&
        primaryMediaItems.length === 0
      ) {
        this.media[0].isPrimary = true;
      }

      if (primaryMediaItems.length > 1) {
        let primaryFound = false;

        this.media = this.media.map((item) => {
          if (
            item.isPrimary &&
            !primaryFound
          ) {
            primaryFound = true;
            return item;
          }

          return {
            ...item,
            isPrimary: false,
          };
        });
      }
    }

    if (
      this.pricing?.maxPrice <
      this.pricing?.minPrice
    ) {
      this.invalidate(
        "pricing.maxPrice",
        "Maximum price cannot be lower than minimum price"
      );
    }

    if (
      this.status === "published" &&
      !this.publishedAt
    ) {
      this.publishedAt = new Date();
    }

    if (
      this.status !== "published"
    ) {
      this.publishedAt =
        this.publishedAt || null;
    }

    if (!this.seo?.title) {
      this.seo.title =
        `${this.name} | ÉLÉGANCE`.slice(
          0,
          70
        );
    }

    if (!this.seo?.description) {
      this.seo.description =
        this.shortDescription.slice(0, 170);
    }
  }
);

productSchema.virtual("variants", {
  ref: "ProductVariant",
  localField: "_id",
  foreignField: "product",
});

productSchema.index({
  name: "text",
  "brand.name": "text",
  tags: "text",
  occasions: "text",
  fabrics: "text",
});

productSchema.index({
  status: 1,
  isFeatured: 1,
  createdAt: -1,
});

productSchema.index({
  genders: 1,
  status: 1,
  createdAt: -1,
});

productSchema.index({
  ageGroups: 1,
  status: 1,
  createdAt: -1,
});

productSchema.index({
  categories: 1,
  status: 1,
});

productSchema.index({
  primaryCategory: 1,
  status: 1,
});

productSchema.index({
  "fashionCollection.slug": 1,
  status: 1,
});

productSchema.index({
  "brand.slug": 1,
  status: 1,
});

productSchema.index({
  "pricing.minPrice": 1,
});

productSchema.index({
  publishedAt: -1,
  status: 1,
});

/*
 * Recalculate storefront summaries from active variants.
 * Legacy variants without an active field remain included.
 *
 * Pass the caller's transaction session for consistent reads/writes.
 * This method never modifies variants, reservations, currency or ratings.
 * Call it explicitly after variant changes; it is not an automatic hook.
 */
productSchema.statics.refreshVariantSummary = async function (
  productId,
  { session = null } = {}
) {
  if (!mongoose.isValidObjectId(productId)) {
    const error = new Error(
      "A valid product ID is required."
    );

    error.statusCode = 400;
    throw error;
  }

  const ProductVariant =
    this.db.model("ProductVariant");

  const query = ProductVariant.find({
    product: productId,
    $or: [
      { active: true },
      { active: { $exists: false } },
    ],
  })
    .select(
      "price compareAtPrice stock reservedStock"
    )
    .lean();

  if (session) {
    query.session(session);
  }

  const variants = await query;

  let minPrice = Infinity;
  let maxPrice = 0;
  let compareAtPrice = 0;
  let hasSale = false;
  let totalStock = 0;
  let availableStock = 0;

  function nonNegativeNumber(value) {
    const number = Number(value);

    return Number.isFinite(number)
      ? Math.max(number, 0)
      : 0;
  }

  for (const variant of variants) {
    const price =
      nonNegativeNumber(variant.price);

    const comparison =
      nonNegativeNumber(
        variant.compareAtPrice
      );

    const stock =
      nonNegativeNumber(variant.stock);

    const reserved =
      nonNegativeNumber(
        variant.reservedStock
      );

    /*
     * Pair the card's comparison price with its
     * minimum selling price.
     *
     * For tied minimum prices, use the largest
     * valid comparison price.
     */
    if (price < minPrice) {
      minPrice = price;

      compareAtPrice =
        comparison > price
          ? comparison
          : 0;
    } else if (
      price === minPrice &&
      comparison > price
    ) {
      compareAtPrice = Math.max(
        compareAtPrice,
        comparison
      );
    }

    maxPrice = Math.max(
      maxPrice,
      price
    );

    hasSale =
      hasSale || comparison > price;

    totalStock += stock;

    availableStock += Math.max(
      stock - reserved,
      0
    );
  }

  return this.findByIdAndUpdate(
    productId,
    {
      $set: {
        "pricing.minPrice":
          variants.length
            ? minPrice
            : 0,

        "pricing.maxPrice":
          maxPrice,

        "pricing.compareAtPrice":
          compareAtPrice,

        "pricing.hasSale":
          hasSale,

        "inventory.totalStock":
          totalStock,

        "inventory.availableStock":
          availableStock,

        "inventory.variantCount":
          variants.length,
      },
    },
    {
      returnDocument: "after",
      runValidators: true,

      ...(session ? { session } : {}),
    }
  );
};

const Product =
  mongoose.models.Product ||
  model("Product", productSchema);

export default Product;