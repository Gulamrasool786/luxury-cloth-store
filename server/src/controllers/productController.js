import Category from "../models/Category.js";
import Product from "../models/Product.js";
import ProductVariant from "../models/ProductVariant.js";

/*
 * =======================================================
 * POPULATION
 * =======================================================
 */

const productPopulateOptions = [
  {
    path: "categories",
    select:
      "name slug path type",
  },

  {
    path: "primaryCategory",
    select:
      "name slug path type",
  },

  {
    path: "variants",

    /*
     * IMPORTANT:
     * ProductVariant uses "active",
     * not "isActive".
     *
     * The $or also supports older
     * variants where active may not
     * have existed yet.
     */
    match: {
      $or: [
        {
          active: true,
        },
        {
          active: {
            $exists: false,
          },
        },
      ],
    },

    select: [
      "sku",
      "color",
      "size",
      "price",
      "compareAtPrice",
      "stock",
      "reservedStock",
      "lowStockThreshold",
      "images",
      "active",
    ].join(" "),

    options: {
      sort: {
        price: 1,
        size: 1,
      },
    },
  },
];

/*
 * =======================================================
 * BASIC HELPERS
 * =======================================================
 */

function normalizeText(
  value
) {
  return String(
    value || ""
  ).trim();
}

function escapeRegularExpression(
  value = ""
) {
  return value.replace(
    /[.*+?^${}()|[\]\\]/g,
    "\\$&"
  );
}

function parseBoolean(
  value
) {
  if (
    value === true ||
    value === "true"
  ) {
    return true;
  }

  if (
    value === false ||
    value === "false"
  ) {
    return false;
  }

  return undefined;
}

function parseNonNegativeNumber(
  value
) {
  if (
    value === "" ||
    value === null ||
    value === undefined
  ) {
    return undefined;
  }

  const number =
    Number(value);

  if (
    !Number.isFinite(
      number
    ) ||
    number < 0
  ) {
    return undefined;
  }

  return number;
}

function parseList(
  value,
  {
    uppercase = false,
  } = {}
) {
  if (
    value === undefined ||
    value === null ||
    value === ""
  ) {
    return [];
  }

  const rawValues =
    Array.isArray(value)
      ? value
      : String(value).split(",");

  const normalized =
    rawValues
      .flatMap((item) =>
        String(item)
          .split(",")
      )
      .map((item) =>
        item.trim()
      )
      .filter(Boolean)
      .map((item) =>
        uppercase
          ? item.toUpperCase()
          : item.toLowerCase()
      );

  return [
    ...new Set(
      normalized
    ),
  ];
}

/*
 * =======================================================
 * PRODUCT IMAGE
 * =======================================================
 */

function getPrimaryImage(
  product
) {
  const media =
    Array.isArray(
      product?.media
    )
      ? product.media
      : [];

  const sortedMedia = [
    ...media,
  ].sort(
    (
      first,
      second
    ) => {
      if (
        first.isPrimary &&
        !second.isPrimary
      ) {
        return -1;
      }

      if (
        !first.isPrimary &&
        second.isPrimary
      ) {
        return 1;
      }

      return (
        Number(
          first.displayOrder ||
            0
        ) -
        Number(
          second.displayOrder ||
            0
        )
      );
    }
  );

  return (
    sortedMedia.find(
      (mediaItem) =>
        mediaItem.type ===
          "image" &&
        mediaItem.url
    ) || null
  );
}

/*
 * =======================================================
 * VARIANT FORMATTER
 * =======================================================
 */

function formatVariant(
  variant
) {
  const stock =
    Number(
      variant?.stock || 0
    );

  const reservedStock =
    Number(
      variant?.reservedStock ||
        0
    );

  return {
    ...variant,

    availableStock:
      Math.max(
        stock -
          reservedStock,
        0
      ),
  };
}

/*
 * =======================================================
 * PRODUCT CARD SERIALIZER
 * =======================================================
 */

function createProductCard(
  product
) {
  const variants =
    (
      product.variants || []
    ).map(
      formatVariant
    );

  const colorMap =
    new Map();

  for (const variant of variants) {
    const slug =
      normalizeText(
        variant?.color?.slug
      );

    if (!slug) {
      continue;
    }

    if (
      !colorMap.has(slug)
    ) {
      colorMap.set(
        slug,
        variant.color
      );
    }
  }

  const availableColors = [
    ...colorMap.values(),
  ];

  const availableSizes = [
    ...new Set(
      variants
        .map(
          (variant) =>
            normalizeText(
              variant.size
            )
        )
        .filter(Boolean)
    ),
  ];

  return {
    _id:
      product._id,

    name:
      product.name,

    slug:
      product.slug,

    shortDescription:
      product.shortDescription,

    brand:
      product.brand,

    /*
     * Correct model field.
     */
    fashionCollection:
      product.fashionCollection,

    /*
     * Backward-compatible alias
     * for any old frontend code
     * using product.collection.
     */
    collection:
      product.fashionCollection,

    genders:
      product.genders,

    ageGroups:
      product.ageGroups,

    categories:
      product.categories,

    primaryCategory:
      product.primaryCategory,

    occasions:
      product.occasions,

    fabrics:
      product.fabrics,

    tags:
      product.tags,

    fit:
      product.fit,

    pattern:
      product.pattern,

    pricing:
      product.pricing,

    inventory:
      product.inventory,

    ratings:
      product.ratings,

    primaryImage:
      getPrimaryImage(
        product
      ),

    availableColors,

    availableSizes,

    isFeatured:
      product.isFeatured,

    isNewArrival:
      product.isNewArrival,

    isBestSeller:
      product.isBestSeller,

    isLimitedEdition:
      product.isLimitedEdition,
  };
}

/*
 * =======================================================
 * CATEGORY FILTER
 * =======================================================
 */

async function applyCategoryFilter(
  filter,
  requestedValue
) {
  if (!requestedValue) {
    return;
  }

  let requestedCategory;

  try {
    requestedCategory =
      decodeURIComponent(
        requestedValue
      )
        .trim()
        .toLowerCase();
  } catch {
    requestedCategory =
      normalizeText(
        requestedValue
      ).toLowerCase();
  }

  if (
    !requestedCategory
  ) {
    return;
  }

  const categoryPath =
    requestedCategory.startsWith(
      "/"
    )
      ? requestedCategory
      : `/${requestedCategory}`;

  const categorySlug =
    requestedCategory
      .split("/")
      .filter(Boolean)
      .at(-1);

  const category =
    await Category.findOne({
      isActive: true,

      $or: [
        {
          path:
            categoryPath,
        },

        {
          slug:
            categorySlug,
        },
      ],
    })
      .select(
        "_id path slug"
      )
      .lean();

  /*
   * No matching category:
   * deliberately return no products.
   */
  if (!category) {
    filter.$and =
      filter.$and || [];

    filter.$and.push({
      _id: {
        $in: [],
      },
    });

    return;
  }

  /*
   * Selecting a parent category
   * should also include products
   * in child categories.
   */
  const escapedPath =
    escapeRegularExpression(
      category.path
    );

  const categoryIds =
    await Category.find({
      isActive: true,

      path: {
        $regex:
          `^${escapedPath}(?:/|$)`,
        $options: "i",
      },
    }).distinct("_id");

  filter.categories = {
    $in:
      categoryIds.length > 0
        ? categoryIds
        : [category._id],
  };
}

/*
 * =======================================================
 * VARIANT FILTERS
 * =======================================================
 */

async function applyVariantFilters(
  filter,
  query,
  availableOnly
) {
  const sizes =
    parseList(
      query.size,
      {
        uppercase: true,
      }
    );

  const colors =
    parseList(
      query.color
    );

  const hasVariantFilter =
    sizes.length > 0 ||
    colors.length > 0;

  if (!hasVariantFilter) {
    return;
  }

  const variantFilter = {
    $and: [
      {
        $or: [
          {
            active: true,
          },

          {
            active: {
              $exists: false,
            },
          },
        ],
      },
    ],
  };

  if (
    sizes.length > 0
  ) {
    variantFilter.size = {
      $in: sizes,
    };
  }

  if (
    colors.length > 0
  ) {
    variantFilter[
      "color.slug"
    ] = {
      $in: colors,
    };
  }

  /*
   * When "available=true" is combined
   * with size/color, require the
   * matching variant itself to have
   * stock.
   */
  if (
    availableOnly === true
  ) {
    variantFilter.$expr = {
      $gt: [
        {
          $subtract: [
            {
              $ifNull: [
                "$stock",
                0,
              ],
            },

            {
              $ifNull: [
                "$reservedStock",
                0,
              ],
            },
          ],
        },

        0,
      ],
    };
  }

  const productIds =
    await ProductVariant.distinct(
      "product",
      variantFilter
    );

  filter.$and =
    filter.$and || [];

  filter.$and.push({
    _id: {
      $in:
        productIds,
    },
  });
}

/*
 * =======================================================
 * BUILD PRODUCT FILTER
 * =======================================================
 */

async function buildProductFilter(
  query
) {
  const filter = {
    status:
      "published",
  };

  /*
   * Gender
   */
  if (
    query.gender
  ) {
    filter.genders =
      normalizeText(
        query.gender
      ).toLowerCase();
  }

  /*
   * Age group
   */
  if (
    query.ageGroup
  ) {
    filter.ageGroups =
      normalizeText(
        query.ageGroup
      ).toLowerCase();
  }

  /*
   * Boolean flags
   */
  const featured =
    parseBoolean(
      query.featured
    );

  const newArrival =
    parseBoolean(
      query.newArrival
    );

  const bestSeller =
    parseBoolean(
      query.bestSeller
    );

  const limitedEdition =
    parseBoolean(
      query.limitedEdition
    );

  const available =
    parseBoolean(
      query.available
    );

  if (
    featured !==
    undefined
  ) {
    filter.isFeatured =
      featured;
  }

  if (
    newArrival !==
    undefined
  ) {
    filter.isNewArrival =
      newArrival;
  }

  if (
    bestSeller !==
    undefined
  ) {
    filter.isBestSeller =
      bestSeller;
  }

  if (
    limitedEdition !==
    undefined
  ) {
    filter.isLimitedEdition =
      limitedEdition;
  }

  /*
   * Fabrics
   */
  const fabrics =
    parseList(
      query.fabric
    );

  if (
    fabrics.length > 0
  ) {
    filter.fabrics = {
      $in: fabrics,
    };
  }

  /*
   * Occasions
   */
  const occasions =
    parseList(
      query.occasion
    );

  if (
    occasions.length > 0
  ) {
    filter.occasions = {
      $in: occasions,
    };
  }

  /*
   * Brand
   */
  const brands =
    parseList(
      query.brand
    );

  if (
    brands.length > 0
  ) {
    filter[
      "brand.slug"
    ] = {
      $in: brands,
    };
  }

  /*
   * Collection
   */
  const collections =
    parseList(
      query.collection
    );

  if (
    collections.length > 0
  ) {
    filter[
      "fashionCollection.slug"
    ] = {
      $in:
        collections,
    };
  }

  /*
   * Price overlap filtering.
   *
   * Product price range must
   * intersect customer range.
   */
  const minPrice =
    parseNonNegativeNumber(
      query.minPrice
    );

  const maxPrice =
    parseNonNegativeNumber(
      query.maxPrice
    );

  if (
    maxPrice !==
    undefined
  ) {
    filter[
      "pricing.minPrice"
    ] = {
      $lte:
        maxPrice,
    };
  }

  if (
    minPrice !==
    undefined
  ) {
    filter[
      "pricing.maxPrice"
    ] = {
      $gte:
        minPrice,
    };
  }

  /*
   * Overall product availability.
   *
   * Variant-specific availability
   * is handled separately below.
   */
  if (
    available === true &&
    !query.size &&
    !query.color
  ) {
    filter[
      "inventory.availableStock"
    ] = {
      $gt: 0,
    };
  }

  /*
   * Category + descendants
   */
  await applyCategoryFilter(
    filter,
    query.category
  );

  /*
   * Size / colour variants
   */
  await applyVariantFilters(
    filter,
    query,
    available
  );

  /*
   * Search
   */
  if (
    normalizeText(
      query.search
    )
  ) {
    const searchPattern =
      new RegExp(
        escapeRegularExpression(
          normalizeText(
            query.search
          )
        ),
        "i"
      );

    filter.$or = [
      {
        name:
          searchPattern,
      },

      {
        "brand.name":
          searchPattern,
      },

      {
        "fashionCollection.name":
          searchPattern,
      },

      {
        tags:
          searchPattern,
      },

      {
        occasions:
          searchPattern,
      },

      {
        fabrics:
          searchPattern,
      },

      {
        fit:
          searchPattern,
      },

      {
        pattern:
          searchPattern,
      },
    ];
  }

  return filter;
}

/*
 * =======================================================
 * SORT
 * =======================================================
 */

function getSortOption(
  sortValue
) {
  const sortOptions = {
    newest: {
      publishedAt: -1,
      createdAt: -1,
      _id: -1,
    },

    oldest: {
      publishedAt: 1,
      createdAt: 1,
      _id: 1,
    },

    "price-low": {
      "pricing.minPrice": 1,
      publishedAt: -1,
      _id: -1,
    },

    "price-high": {
      "pricing.minPrice": -1,
      publishedAt: -1,
      _id: -1,
    },

    rating: {
      "ratings.average": -1,
      "ratings.count": -1,
      publishedAt: -1,
      _id: -1,
    },

    "best-selling": {
      isBestSeller: -1,
      publishedAt: -1,
      _id: -1,
    },

    name: {
      name: 1,
      _id: 1,
    },
  };

  return (
    sortOptions[
      sortValue
    ] ||
    sortOptions.newest
  );
}

/*
 * =======================================================
 * GET PRODUCTS
 * =======================================================
 */

export async function getProducts(
  req,
  res
) {
  const page =
    Math.max(
      Number.parseInt(
        req.query.page,
        10
      ) || 1,
      1
    );

  const limit =
    Math.min(
      Math.max(
        Number.parseInt(
          req.query.limit,
          10
        ) || 12,
        1
      ),
      48
    );

  const skip =
    (page - 1) *
    limit;

  const filter =
    await buildProductFilter(
      req.query
    );

  const sort =
    getSortOption(
      req.query.sort
    );

  const [
    products,
    totalProducts,
  ] =
    await Promise.all([
      Product.find(
        filter
      )
        .sort(sort)
        .skip(skip)
        .limit(limit)
        .populate(
          productPopulateOptions
        )
        .lean(),

      Product.countDocuments(
        filter
      ),
    ]);

  const totalPages =
    Math.ceil(
      totalProducts /
        limit
    );

  return res
    .status(200)
    .json({
      success: true,

      pagination: {
        page,
        limit,

        totalProducts,

        totalPages,

        hasNextPage:
          page *
            limit <
          totalProducts,

        hasPreviousPage:
          page > 1,
      },

      data:
        products.map(
          createProductCard
        ),
    });
}

/*
 * =======================================================
 * FILTER OPTIONS
 * =======================================================
 *
 * Supplies dynamic filter options
 * to the frontend instead of
 * hard-coding sizes, colours,
 * fabrics etc.
 * =======================================================
 */

export async function getProductFilterOptions(
  req,
  res
) {
  const activeVariantFilter = {
    $or: [
      {
        active: true,
      },

      {
        active: {
          $exists: false,
        },
      },
    ],
  };

  const [
    sizes,
    colors,
    fabrics,
    occasions,
    brands,
    collections,
  ] =
    await Promise.all([
      ProductVariant.distinct(
        "size",
        activeVariantFilter
      ),

      ProductVariant.aggregate([
        {
          $match:
            activeVariantFilter,
        },

        {
          $match: {
            "color.slug": {
              $nin: [
                "",
                null,
              ],
            },
          },
        },

        {
          $group: {
            _id:
              "$color.slug",

            name: {
              $first:
                "$color.name",
            },

            hex: {
              $first:
                "$color.hex",
            },
          },
        },

        {
          $sort: {
            name: 1,
          },
        },
      ]),

      Product.distinct(
        "fabrics",
        {
          status:
            "published",
        }
      ),

      Product.distinct(
        "occasions",
        {
          status:
            "published",
        }
      ),

      Product.aggregate([
        {
          $match: {
            status:
              "published",

            "brand.slug": {
              $nin: [
                "",
                null,
              ],
            },
          },
        },

        {
          $group: {
            _id:
              "$brand.slug",

            name: {
              $first:
                "$brand.name",
            },
          },
        },

        {
          $sort: {
            name: 1,
          },
        },
      ]),

      Product.aggregate([
        {
          $match: {
            status:
              "published",

            "fashionCollection.slug":
              {
                $nin: [
                  "",
                  null,
                ],
              },
          },
        },

        {
          $group: {
            _id:
              "$fashionCollection.slug",

            name: {
              $first:
                "$fashionCollection.name",
            },
          },
        },

        {
          $sort: {
            name: 1,
          },
        },
      ]),
    ]);

  return res
    .status(200)
    .json({
      success: true,

      data: {
        sizes:
          sizes
            .filter(Boolean)
            .sort(),

        colors:
          colors.map(
            (color) => ({
              slug:
                color._id,

              name:
                color.name,

              hex:
                color.hex ||
                "",
            })
          ),

        fabrics:
          fabrics
            .filter(Boolean)
            .sort(),

        occasions:
          occasions
            .filter(Boolean)
            .sort(),

        brands:
          brands.map(
            (brand) => ({
              slug:
                brand._id,

              name:
                brand.name,
            })
          ),

        collections:
          collections.map(
            (collection) => ({
              slug:
                collection._id,

              name:
                collection.name,
            })
          ),
      },
    });
}

/*
 * =======================================================
 * FEATURED PRODUCTS
 * =======================================================
 */

export async function getFeaturedProducts(
  req,
  res
) {
  const limit =
    Math.min(
      Math.max(
        Number.parseInt(
          req.query.limit,
          10
        ) || 8,
        1
      ),
      16
    );

  const products =
    await Product.find({
      status:
        "published",

      isFeatured:
        true,
    })
      .sort({
        isBestSeller: -1,
        publishedAt: -1,
        _id: -1,
      })
      .limit(limit)
      .populate(
        productPopulateOptions
      )
      .lean();

  return res
    .status(200)
    .json({
      success: true,

      count:
        products.length,

      data:
        products.map(
          createProductCard
        ),
    });
}

/*
 * =======================================================
 * PRODUCT DETAILS
 * =======================================================
 */

export async function getProductBySlug(
  req,
  res
) {
  const slug =
    normalizeText(
      req.params.slug
    ).toLowerCase();

  const product =
    await Product.findOne({
      slug,

      status:
        "published",
    })
      .populate(
        productPopulateOptions
      )
      .lean();

  if (!product) {
    return res
      .status(404)
      .json({
        success: false,

        message:
          "Product was not found",
      });
  }

  const variants =
    (
      product.variants ||
      []
    ).map(
      formatVariant
    );

  return res
    .status(200)
    .json({
      success: true,

      data: {
        ...product,

        variants,

        primaryImage:
          getPrimaryImage(
            product
          ),
      },
    });
}