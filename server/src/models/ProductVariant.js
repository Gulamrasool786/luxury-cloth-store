import mongoose from "mongoose";

const {
  Schema,
  model,
} = mongoose;

/*
 * =======================================================
 * HELPERS
 * =======================================================
 */

function createSlug(
  value = ""
) {
  return String(
    value || ""
  )
    .normalize("NFKD")
    .replace(
      /[\u0300-\u036f]/g,
      ""
    )
    .trim()
    .toLowerCase()
    .replace(
      /&/g,
      "and"
    )
    .replace(
      /[^a-z0-9]+/g,
      "-"
    )
    .replace(
      /^-+|-+$/g,
      ""
    );
}

function normalizeText(
  value
) {
  return String(
    value || ""
  ).trim();
}

function isWholeNumber(
  value
) {
  return (
    Number.isInteger(
      value
    ) &&
    value >= 0
  );
}

/*
 * =======================================================
 * VARIANT IMAGE
 * =======================================================
 */

const variantImageSchema =
  new Schema(
    {
      url: {
        type:
          String,

        required: [
          true,
          "Variant image URL is required",
        ],

        trim:
          true,
      },

      publicId: {
        type:
          String,

        trim:
          true,

        default:
          "",
      },

      alt: {
        type:
          String,

        trim:
          true,

        maxlength: [
          250,
          "Variant image alt text cannot exceed 250 characters",
        ],

        default:
          "",
      },
    },

    {
      _id:
        false,
    }
  );

/*
 * =======================================================
 * PRODUCT VARIANT
 * =======================================================
 */

const productVariantSchema =
  new Schema(
    {
      /*
       * -------------------------------------------------
       * PARENT PRODUCT
       * -------------------------------------------------
       */

      product: {
        type:
          Schema.Types
            .ObjectId,

        ref:
          "Product",

        required: [
          true,
          "Parent product is required",
        ],

        index:
          true,
      },

      /*
       * -------------------------------------------------
       * SKU
       * -------------------------------------------------
       *
       * Every physical sellable combination must have
       * its own globally unique SKU.
       *
       * Example:
       *
       * ELG-SHER-WC-M
       * ELG-SHER-WC-L
       * ELG-SHER-MAR-XL
       */

      sku: {
        type:
          String,

        required: [
          true,
          "Variant SKU is required",
        ],

        unique:
          true,

        trim:
          true,

        uppercase:
          true,

        maxlength: [
          100,
          "Variant SKU cannot exceed 100 characters",
        ],
      },

      /*
       * -------------------------------------------------
       * COLOUR
       * -------------------------------------------------
       */

      color: {
        name: {
          type:
            String,

          required: [
            true,
            "Variant colour is required",
          ],

          trim:
            true,

          maxlength: [
            100,
            "Variant colour name cannot exceed 100 characters",
          ],
        },

        slug: {
          type:
            String,

          required: [
            true,
            "Variant colour slug is required",
          ],

          trim:
            true,

          lowercase:
            true,

          maxlength: [
            120,
            "Variant colour slug cannot exceed 120 characters",
          ],

          match: [
            /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
            "Variant colour slug contains invalid characters",
          ],
        },

        hex: {
          type:
            String,

          trim:
            true,

          default:
            "",

          match: [
            /^$|^#[0-9A-Fa-f]{6}$/,
            "Colour hex must use a format like #171717",
          ],
        },
      },

      /*
       * -------------------------------------------------
       * SIZE
       * -------------------------------------------------
       *
       * String is intentional.
       *
       * Allows:
       * XS / S / M / L / XL / XXL / 3XL
       *
       * and:
       * 38 / 40 / 42 / 44
       */

      size: {
        type:
          String,

        required: [
          true,
          "Variant size is required",
        ],

        trim:
          true,

        uppercase:
          true,

        maxlength: [
          30,
          "Variant size cannot exceed 30 characters",
        ],
      },

      /*
       * -------------------------------------------------
       * SELLING PRICE
       * -------------------------------------------------
       */

      price: {
        type:
          Number,

        required: [
          true,
          "Variant price is required",
        ],

        min: [
          0,
          "Variant price cannot be negative",
        ],
      },

      /*
       * -------------------------------------------------
       * COMPARE-AT / ORIGINAL PRICE
       * -------------------------------------------------
       *
       * 0 means:
       * no comparison price.
       *
       * Otherwise it must not be lower
       * than selling price.
       */

      compareAtPrice: {
        type:
          Number,

        min: [
          0,
          "Comparison price cannot be negative",
        ],

        default:
          0,

        validate: {
          validator:
            function validateCompareAtPrice(
              value
            ) {
              const compareAtPrice =
                Number(
                  value ||
                    0
                );

              const sellingPrice =
                Number(
                  this.price ||
                    0
                );

              return (
                compareAtPrice ===
                  0 ||
                compareAtPrice >=
                  sellingPrice
              );
            },

          message:
            "Comparison price must be zero or greater than/equal to the selling price.",
        },
      },

      /*
       * -------------------------------------------------
       * INTERNAL COST PRICE
       * -------------------------------------------------
       *
       * Hidden from normal queries.
       */

      costPrice: {
        type:
          Number,

        min: [
          0,
          "Cost price cannot be negative",
        ],

        default:
          0,

        select:
          false,
      },

      /*
       * -------------------------------------------------
       * INVENTORY
       * -------------------------------------------------
       *
       * IMPORTANT:
       *
       * We are NOT changing your current stock model.
       *
       * Your current checkout decreases `stock`
       * when an order is created.
       *
       * Cancellation / expiry restores it.
       *
       * reservedStock remains supported for future
       * or existing reservation logic.
       */

      stock: {
        type:
          Number,

        required: [
          true,
          "Variant stock is required",
        ],

        min: [
          0,
          "Stock cannot be negative",
        ],

        default:
          0,

        validate: {
          validator:
            isWholeNumber,

          message:
            "Stock must be a whole number.",
        },
      },

      reservedStock: {
        type:
          Number,

        min: [
          0,
          "Reserved stock cannot be negative",
        ],

        default:
          0,

        validate: {
          validator:
            isWholeNumber,

          message:
            "Reserved stock must be a whole number.",
        },
      },

      lowStockThreshold: {
        type:
          Number,

        min: [
          0,
          "Low-stock threshold cannot be negative",
        ],

        default:
          5,

        validate: {
          validator:
            isWholeNumber,

          message:
            "Low-stock threshold must be a whole number.",
        },
      },

      /*
       * -------------------------------------------------
       * BARCODE
       * -------------------------------------------------
       */

      barcode: {
        type:
          String,

        trim:
          true,

        maxlength: [
          100,
          "Barcode cannot exceed 100 characters",
        ],

        default:
          "",
      },

      /*
       * -------------------------------------------------
       * SHIPPING WEIGHT
       * -------------------------------------------------
       */

      weightGrams: {
        type:
          Number,

        min: [
          0,
          "Variant weight cannot be negative",
        ],

        default:
          0,
      },

      /*
       * -------------------------------------------------
       * VARIANT-SPECIFIC IMAGES
       * -------------------------------------------------
       *
       * Example:
       *
       * White variants
       * → white images
       *
       * Maroon variants
       * → maroon images
       */

      images: {
        type: [
          variantImageSchema,
        ],

        default:
          [],
      },

      /*
       * -------------------------------------------------
       * ACTIVE / DISABLED
       * -------------------------------------------------
       *
       * Prefer disabling historical variants
       * instead of deleting them.
       */

      active: {
        type:
          Boolean,

        default:
          true,

        index:
          true,
      },
    },

    {
      timestamps:
        true,

      versionKey:
        false,

      toJSON: {
        virtuals:
          true,
      },

      toObject: {
        virtuals:
          true,
      },
    }
  );

/*
 * =======================================================
 * NORMALIZE BEFORE VALIDATION
 * =======================================================
 */

productVariantSchema.pre(
  "validate",

  function normalizeVariant() {
    /*
     * SKU
     */

    this.sku =
      normalizeText(
        this.sku
      ).toUpperCase();

    /*
     * Size
     */

    this.size =
      normalizeText(
        this.size
      ).toUpperCase();

    /*
     * Colour
     */

    if (
      this.color
    ) {
      this.color.name =
        normalizeText(
          this.color.name
        );

      /*
       * Keep supplied slug stable.
       *
       * If no slug exists, create one
       * from the colour display name.
       */

      this.color.slug =
        createSlug(
          this.color.slug ||
            this.color.name
        );

      /*
       * Standardize hex:
       *
       * #ffffff
       * becomes
       * #FFFFFF
       */

      this.color.hex =
        normalizeText(
          this.color.hex
        ).toUpperCase();
    }

    /*
     * Barcode
     */

    this.barcode =
      normalizeText(
        this.barcode
      );

    /*
     * Variant images
     */

    if (
      Array.isArray(
        this.images
      )
    ) {
      /*
       * Remove completely empty image entries.
       */

      this.images =
        this.images
          .filter(
            (image) =>
              normalizeText(
                image?.url
              )
          )
          .map(
            (
              image
            ) => ({
              url:
                normalizeText(
                  image.url
                ),

              publicId:
                normalizeText(
                  image.publicId
                ),

              alt:
                normalizeText(
                  image.alt
                ) ||
                [
                  this.color
                    ?.name,

                  this.size,
                ]
                  .filter(
                    Boolean
                  )
                  .join(
                    " "
                  ),
            })
          );
    }
  }
);

/*
 * =======================================================
 * DOCUMENT VALIDATION
 * =======================================================
 */

productVariantSchema.pre(
  "validate",

  function validateVariantInventory() {
    /*
     * Defensive integer validation.
     *
     * The individual schema fields already validate
     * this, but this makes the intent very clear.
     */

    if (
      !isWholeNumber(
        Number(
          this.stock
        )
      )
    ) {
      this.invalidate(
        "stock",
        "Stock must be a whole number."
      );
    }

    if (
      !isWholeNumber(
        Number(
          this.reservedStock
        )
      )
    ) {
      this.invalidate(
        "reservedStock",
        "Reserved stock must be a whole number."
      );
    }

    if (
      !isWholeNumber(
        Number(
          this.lowStockThreshold
        )
      )
    ) {
      this.invalidate(
        "lowStockThreshold",
        "Low-stock threshold must be a whole number."
      );
    }
  }
);

/*
 * =======================================================
 * VIRTUAL — AVAILABLE STOCK
 * =======================================================
 */

productVariantSchema
  .virtual(
    "availableStock"
  )
  .get(
    function getAvailableStock() {
      const stock =
        Number(
          this.stock ||
            0
        );

      const reservedStock =
        Number(
          this.reservedStock ||
            0
        );

      return Math.max(
        stock -
          reservedStock,
        0
      );
    }
  );

/*
 * =======================================================
 * VIRTUAL — IN STOCK
 * =======================================================
 */

productVariantSchema
  .virtual(
    "inStock"
  )
  .get(
    function getInStock() {
      return (
        this.active ===
          true &&
        this.availableStock >
          0
      );
    }
  );

/*
 * =======================================================
 * VIRTUAL — LOW STOCK
 * =======================================================
 */

productVariantSchema
  .virtual(
    "isLowStock"
  )
  .get(
    function getIsLowStock() {
      const availableStock =
        Number(
          this.availableStock ||
            0
        );

      const threshold =
        Number(
          this.lowStockThreshold ||
            0
        );

      return (
        this.active ===
          true &&
        availableStock >
          0 &&
        availableStock <=
          threshold
      );
    }
  );

/*
 * =======================================================
 * VIRTUAL — SALE STATUS
 * =======================================================
 */

productVariantSchema
  .virtual(
    "isOnSale"
  )
  .get(
    function getIsOnSale() {
      const price =
        Number(
          this.price ||
            0
        );

      const compareAtPrice =
        Number(
          this.compareAtPrice ||
            0
        );

      return (
        compareAtPrice >
          0 &&
        compareAtPrice >
          price
      );
    }
  );

/*
 * =======================================================
 * VIRTUAL — DISCOUNT PERCENTAGE
 * =======================================================
 */

productVariantSchema
  .virtual(
    "discountPercentage"
  )
  .get(
    function getDiscountPercentage() {
      const price =
        Number(
          this.price ||
            0
        );

      const compareAtPrice =
        Number(
          this.compareAtPrice ||
            0
        );

      if (
        compareAtPrice <=
          0 ||
        compareAtPrice <=
          price
      ) {
        return 0;
      }

      const discount =
        (
          (
            compareAtPrice -
            price
          ) /
          compareAtPrice
        ) *
        100;

      return Math.round(
        discount
      );
    }
  );

/*
 * =======================================================
 * INDEXES
 * =======================================================
 */

/*
 * Prevent duplicate combination inside
 * the same Product.
 *
 * Allowed:
 *
 * Sherwani:
 * White / M
 * White / L
 *
 * NOT allowed:
 *
 * Sherwani:
 * White / M
 * White / M
 */

productVariantSchema.index(
  {
    product:
      1,

    "color.slug":
      1,

    size:
      1,
  },

  {
    unique:
      true,

    name:
      "unique_product_color_size",
  }
);

/*
 * Product catalogue / product-detail queries.
 *
 * IMPORTANT FIX:
 *
 * Old code had:
 *
 * Active: 1   ❌
 *
 * Correct field:
 *
 * active: 1   ✅
 */

productVariantSchema.index(
  {
    product:
      1,

    active:
      1,

    price:
      1,
  },

  {
    name:
      "product_active_price",
  }
);

/*
 * Inventory/admin queries.
 */

productVariantSchema.index(
  {
    stock:
      1,

    reservedStock:
      1,

    lowStockThreshold:
      1,
  },

  {
    name:
      "variant_inventory",
  }
);

/*
 * Helpful for colour selection on
 * Product Details.
 */

productVariantSchema.index(
  {
    product:
      1,

    "color.slug":
      1,

    active:
      1,
  },

  {
    name:
      "product_color_active",
  }
);

/*
 * Helpful for size availability.
 */

productVariantSchema.index(
  {
    product:
      1,

    size:
      1,

    active:
      1,
  },

  {
    name:
      "product_size_active",
  }
);

/*
 * =======================================================
 * MODEL
 * =======================================================
 */

const ProductVariant =
  mongoose.models
    .ProductVariant ||
  model(
    "ProductVariant",
    productVariantSchema
  );

export default ProductVariant;