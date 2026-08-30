import "dotenv/config";
import mongoose from "mongoose";
import connectDB from "../config/db.js";
import Category from "../models/Category.js";
import Product from "../models/Product.js";
import ProductVariant from "../models/ProductVariant.js";

function placeholderImage(productName) {
  const encodedName = encodeURIComponent(
    productName
  );

  return `https://placehold.co/900x1200/171717/d4af37?text=${encodedName}`;
}

function createSkuPart(value = "") {
  return value
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function expandVariantGroups(groups) {
  return groups.flatMap((group) =>
    group.sizes.map((size, index) => ({
      sku: [
        group.skuPrefix,
        createSkuPart(group.colorName),
        createSkuPart(size),
      ].join("-"),

      color: {
        name: group.colorName,
        slug: group.colorName
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-"),
        hex: group.colorHex,
      },

      size,
      price: group.price,
      compareAtPrice:
        group.compareAtPrice || 0,
      costPrice: group.costPrice || 0,
      stock: Array.isArray(group.stock)
        ? group.stock[index] || 0
        : group.stock || 0,
      reservedStock: 0,
      lowStockThreshold: 3,
      weightGrams: group.weightGrams || 0,
      isActive: true,
    }))
  );
}

const products = [
  {
    name: "Royal Velvet Evening Dress",
    slug: "royal-velvet-evening-dress",

    shortDescription:
      "A sculpted velvet evening dress with timeless refinement.",

    description:
      "The Royal Velvet Evening Dress combines a graceful silhouette, luxurious velvet and precise tailoring. Designed for evening celebrations, formal dinners and sophisticated occasions.",

    brand: {
      name: "ÉLÉGANCE Atelier",
    },

    collection: {
      name: "Midnight Elegance",
    },

    genders: ["women"],
    ageGroups: ["adult"],

    categoryPaths: [
      "/women",
      "/women/dresses",
      "/women/dresses/evening-dresses",
    ],

    primaryCategoryPath:
      "/women/dresses/evening-dresses",

    occasions: [
      "evening",
      "party",
      "formal",
    ],

    fabrics: ["velvet", "silk lining"],

    tags: [
      "luxury dress",
      "evening dress",
      "velvet",
    ],

    fit: "Tailored fit",
    pattern: "Solid",

    details: {
      neckline: "Sculpted neckline",
      sleeveLength: "Full sleeve",
      closure: "Concealed back zip",
      countryOfOrigin: "India",
    },

    careInstructions: [
      "Dry clean only",
      "Store in a garment bag",
      "Do not expose to direct sunlight",
    ],

    status: "published",
    isFeatured: true,
    isNewArrival: true,
    isBestSeller: true,
    isLimitedEdition: true,

    ratings: {
      average: 4.9,
      count: 48,
    },

    variantGroups: [
      {
        skuPrefix: "RVD",
        colorName: "Midnight Black",
        colorHex: "#171717",
        sizes: ["XS", "S", "M", "L", "XL"],
        price: 12999,
        compareAtPrice: 15999,
        costPrice: 6200,
        stock: [4, 8, 12, 9, 5],
        weightGrams: 850,
      },

      {
        skuPrefix: "RVD",
        colorName: "Royal Burgundy",
        colorHex: "#6D071A",
        sizes: ["S", "M", "L", "XL"],
        price: 13999,
        compareAtPrice: 16999,
        costPrice: 6800,
        stock: [6, 10, 7, 4],
        weightGrams: 850,
      },
    ],
  },

  {
    name: "Heritage Handwoven Silk Saree",
    slug: "heritage-handwoven-silk-saree",

    shortDescription:
      "A handwoven silk saree inspired by royal Indian craftsmanship.",

    description:
      "Created for weddings and festive celebrations, this silk saree combines heritage-inspired detailing with a refined contemporary colour palette.",

    brand: {
      name: "ÉLÉGANCE Heritage",
    },

    collection: {
      name: "Royal Heritage",
    },

    genders: ["women"],
    ageGroups: ["adult"],

    categoryPaths: [
      "/women",
      "/women/ethnic-wear",
      "/women/ethnic-wear/sarees",
    ],

    primaryCategoryPath:
      "/women/ethnic-wear/sarees",

    occasions: [
      "wedding",
      "festive",
      "traditional",
    ],

    fabrics: ["silk"],

    tags: [
      "silk saree",
      "wedding saree",
      "heritage",
    ],

    fit: "Unstitched",
    pattern: "Woven",

    details: {
      neckline: "",
      sleeveLength: "",
      closure: "",
      countryOfOrigin: "India",
    },

    careInstructions: [
      "Dry clean only",
      "Store folded in muslin cloth",
      "Air periodically",
    ],

    status: "published",
    isFeatured: true,
    isNewArrival: false,
    isBestSeller: true,
    isLimitedEdition: false,

    ratings: {
      average: 4.8,
      count: 71,
    },

    variantGroups: [
      {
        skuPrefix: "HSS",
        colorName: "Antique Gold",
        colorHex: "#B08D57",
        sizes: ["FREE"],
        price: 18999,
        compareAtPrice: 21999,
        costPrice: 9200,
        stock: [14],
        weightGrams: 950,
      },

      {
        skuPrefix: "HSS",
        colorName: "Emerald Green",
        colorHex: "#0B6B4F",
        sizes: ["FREE"],
        price: 19499,
        compareAtPrice: 22999,
        costPrice: 9500,
        stock: [9],
        weightGrams: 950,
      },
    ],
  },

  {
    name: "Midnight Tailored Blazer",
    slug: "midnight-tailored-blazer",

    shortDescription:
      "A sharply tailored blazer created for modern formal dressing.",

    description:
      "The Midnight Tailored Blazer features structured shoulders, refined lapels and a premium wool-blend construction for business and evening occasions.",

    brand: {
      name: "ÉLÉGANCE Homme",
    },

    collection: {
      name: "Modern Formal",
    },

    genders: ["men"],
    ageGroups: ["adult"],

    categoryPaths: [
      "/men",
      "/men/suits-and-blazers",
    ],

    primaryCategoryPath:
      "/men/suits-and-blazers",

    occasions: [
      "office",
      "formal",
      "evening",
    ],

    fabrics: [
      "wool blend",
      "viscose lining",
    ],

    tags: [
      "men blazer",
      "formal blazer",
      "tailored",
    ],

    fit: "Slim tailored fit",
    pattern: "Solid",

    details: {
      neckline: "Notched lapel",
      sleeveLength: "Full sleeve",
      closure: "Two-button closure",
      countryOfOrigin: "India",
    },

    careInstructions: [
      "Dry clean only",
      "Use a broad-shoulder hanger",
      "Steam lightly when required",
    ],

    status: "published",
    isFeatured: true,
    isNewArrival: true,
    isBestSeller: false,
    isLimitedEdition: false,

    ratings: {
      average: 4.7,
      count: 35,
    },

    variantGroups: [
      {
        skuPrefix: "MTB",
        colorName: "Midnight Navy",
        colorHex: "#101827",
        sizes: ["S", "M", "L", "XL", "XXL"],
        price: 10999,
        compareAtPrice: 13999,
        costPrice: 5400,
        stock: [5, 11, 13, 8, 4],
        weightGrams: 900,
      },

      {
        skuPrefix: "MTB",
        colorName: "Charcoal",
        colorHex: "#36454F",
        sizes: ["M", "L", "XL"],
        price: 11499,
        compareAtPrice: 13999,
        costPrice: 5600,
        stock: [8, 9, 6],
        weightGrams: 900,
      },
    ],
  },

  {
    name: "Ivory Premium Linen Shirt",
    slug: "ivory-premium-linen-shirt",

    shortDescription:
      "A breathable premium linen shirt with understated luxury.",

    description:
      "A refined linen shirt designed for warm-weather occasions, modern office dressing and elevated casual style.",

    brand: {
      name: "ÉLÉGANCE Homme",
    },

    collection: {
      name: "The Linen Story",
    },

    genders: ["men"],
    ageGroups: ["teen", "adult"],

    categoryPaths: [
      "/men",
      "/men/shirts",
      "/men/shirts/formal-shirts",
    ],

    primaryCategoryPath:
      "/men/shirts/formal-shirts",

    occasions: [
      "office",
      "casual",
      "vacation",
    ],

    fabrics: ["linen"],

    tags: [
      "linen shirt",
      "men shirt",
      "summer",
    ],

    fit: "Regular fit",
    pattern: "Solid",

    details: {
      neckline: "Spread collar",
      sleeveLength: "Full sleeve",
      closure: "Button closure",
      countryOfOrigin: "India",
    },

    careInstructions: [
      "Gentle cold wash",
      "Do not bleach",
      "Iron at medium temperature",
    ],

    status: "published",
    isFeatured: true,
    isNewArrival: true,
    isBestSeller: false,
    isLimitedEdition: false,

    ratings: {
      average: 4.6,
      count: 28,
    },

    variantGroups: [
      {
        skuPrefix: "PLS",
        colorName: "Ivory",
        colorHex: "#FFFFF0",
        sizes: ["S", "M", "L", "XL", "XXL"],
        price: 4999,
        compareAtPrice: 5999,
        costPrice: 2300,
        stock: [7, 15, 18, 12, 6],
        weightGrams: 380,
      },
    ],
  },

  {
    name: "Rose Celebration Dress",
    slug: "rose-celebration-dress",

    shortDescription:
      "An elegant celebration dress designed for joyful occasions.",

    description:
      "A delicately finished kids celebration dress with a comfortable lining and graceful layered silhouette.",

    brand: {
      name: "ÉLÉGANCE Junior",
    },

    collection: {
      name: "Little Celebrations",
    },

    genders: ["kids"],
    ageGroups: ["toddler", "child"],

    categoryPaths: [
      "/kids",
      "/kids/girls",
      "/kids/party-wear",
    ],

    primaryCategoryPath: "/kids/girls",

    occasions: [
      "party",
      "birthday",
      "wedding",
    ],

    fabrics: ["tulle", "cotton lining"],

    tags: [
      "girls dress",
      "kids party dress",
      "celebration",
    ],

    fit: "Comfort fit",
    pattern: "Embellished",

    details: {
      neckline: "Round neck",
      sleeveLength: "Sleeveless",
      closure: "Back zip",
      countryOfOrigin: "India",
    },

    careInstructions: [
      "Gentle hand wash",
      "Do not wring",
      "Dry in shade",
    ],

    status: "published",
    isFeatured: true,
    isNewArrival: true,
    isBestSeller: true,
    isLimitedEdition: false,

    ratings: {
      average: 4.9,
      count: 54,
    },

    variantGroups: [
      {
        skuPrefix: "RCD",
        colorName: "Dusty Rose",
        colorHex: "#C08081",
        sizes: [
          "2-3Y",
          "4-5Y",
          "6-7Y",
          "8-9Y",
          "10-11Y",
        ],
        price: 5999,
        compareAtPrice: 6999,
        costPrice: 2800,
        stock: [5, 9, 11, 8, 4],
        weightGrams: 450,
      },
    ],
  },

  {
    name: "Royal Boys Bandhgala Set",
    slug: "royal-boys-bandhgala-set",

    shortDescription:
      "A regal bandhgala set for weddings and festive occasions.",

    description:
      "A refined boys bandhgala ensemble featuring a structured jacket, elegant buttons and comfortable coordinated trousers.",

    brand: {
      name: "ÉLÉGANCE Junior",
    },

    collection: {
      name: "Little Royalty",
    },

    genders: ["kids"],
    ageGroups: ["child", "teen"],

    categoryPaths: [
      "/kids",
      "/kids/boys",
      "/kids/traditional-wear",
    ],

    primaryCategoryPath: "/kids/boys",

    occasions: [
      "wedding",
      "festive",
      "traditional",
    ],

    fabrics: [
      "jacquard",
      "cotton blend",
    ],

    tags: [
      "boys bandhgala",
      "kids ethnic wear",
      "wedding",
    ],

    fit: "Regular fit",
    pattern: "Textured",

    details: {
      neckline: "Mandarin collar",
      sleeveLength: "Full sleeve",
      closure: "Button closure",
      countryOfOrigin: "India",
    },

    careInstructions: [
      "Dry clean recommended",
      "Store on a hanger",
      "Iron at low temperature",
    ],

    status: "published",
    isFeatured: true,
    isNewArrival: false,
    isBestSeller: false,
    isLimitedEdition: false,

    ratings: {
      average: 4.7,
      count: 22,
    },

    variantGroups: [
      {
        skuPrefix: "BGS",
        colorName: "Royal Blue",
        colorHex: "#4169E1",
        sizes: [
          "6-7Y",
          "8-9Y",
          "10-11Y",
          "12-13Y",
        ],
        price: 7499,
        compareAtPrice: 8999,
        costPrice: 3600,
        stock: [6, 10, 8, 5],
        weightGrams: 700,
      },
    ],
  },
];

async function resolveCategories(productData) {
  const categoryDocuments = await Category.find({
    path: {
      $in: productData.categoryPaths,
    },
    isActive: true,
  }).lean();

  const categoryMap = new Map(
    categoryDocuments.map((category) => [
      category.path,
      category,
    ])
  );

  const missingCategories =
    productData.categoryPaths.filter(
      (path) => !categoryMap.has(path)
    );

  if (missingCategories.length > 0) {
    throw new Error(
      [
        `Missing categories for ${productData.name}:`,
        missingCategories.join(", "),
        "Run npm run seed:categories first.",
      ].join(" ")
    );
  }

  const primaryCategory = categoryMap.get(
    productData.primaryCategoryPath
  );

  if (!primaryCategory) {
    throw new Error(
      `Primary category was not found: ${productData.primaryCategoryPath}`
    );
  }

  return {
    categoryIds: productData.categoryPaths.map(
      (path) => categoryMap.get(path)._id
    ),

    primaryCategoryId: primaryCategory._id,
  };
}

async function updateProductSummary(productId) {
  const variants = await ProductVariant.find({
    product: productId,
    isActive: true,
  }).lean();

  if (variants.length === 0) {
    await Product.updateOne(
      {
        _id: productId,
      },
      {
        $set: {
          pricing: {
            minPrice: 0,
            maxPrice: 0,
            compareAtPrice: 0,
            hasSale: false,
            currency: "INR",
          },

          inventory: {
            totalStock: 0,
            availableStock: 0,
            variantCount: 0,
          },
        },
      }
    );

    return;
  }

  const prices = variants.map(
    (variant) => variant.price
  );

  const cheapestVariant = [...variants].sort(
    (first, second) =>
      first.price - second.price
  )[0];

  const totalStock = variants.reduce(
    (total, variant) =>
      total + variant.stock,
    0
  );

  const availableStock = variants.reduce(
    (total, variant) =>
      total +
      Math.max(
        variant.stock -
          variant.reservedStock,
        0
      ),
    0
  );

  const hasSale = variants.some(
    (variant) =>
      variant.compareAtPrice > variant.price
  );

  await Product.updateOne(
    {
      _id: productId,
    },
    {
      $set: {
        pricing: {
          minPrice: Math.min(...prices),
          maxPrice: Math.max(...prices),

          compareAtPrice:
            cheapestVariant.compareAtPrice || 0,

          hasSale,
          currency: "INR",
        },

        inventory: {
          totalStock,
          availableStock,
          variantCount: variants.length,
        },
      },
    }
  );
}

async function seedProducts() {
  try {
    await connectDB();

    console.log("Starting product seed...");

    for (const productData of products) {
      const {
        categoryPaths,
        primaryCategoryPath,
        variantGroups,
        ...productFields
      } = productData;

      const {
        categoryIds,
        primaryCategoryId,
      } = await resolveCategories(productData);

      const productImage = placeholderImage(
        productData.name
      );

      const product =
        await Product.findOneAndUpdate(
          {
            slug: productFields.slug,
          },
          {
            $set: {
              ...productFields,
              categories: categoryIds,
              primaryCategory:
                primaryCategoryId,

              media: [
                {
                  type: "image",
                  url: productImage,
                  alt: productData.name,
                  displayOrder: 0,
                  isPrimary: true,
                },
              ],

              publishedAt: new Date(),

              seo: {
                title: `${productData.name} | ÉLÉGANCE`,

                description:
                  productData.shortDescription,
              },
            },
          },
          {
            returnDocument: "after",
            upsert: true,
            runValidators: true,
            setDefaultsOnInsert: true,
          }
        );

      const variants = expandVariantGroups(
        variantGroups
      );

      const activeSkus = variants.map(
        (variant) => variant.sku
      );

      for (const variant of variants) {
        await ProductVariant.findOneAndUpdate(
          {
            sku: variant.sku,
          },
          {
            $set: {
              ...variant,
              product: product._id,
            },
          },
          {
            returnDocument: "after",
            upsert: true,
            runValidators: true,
            setDefaultsOnInsert: true,
          }
        );
      }

      await ProductVariant.deleteMany({
        product: product._id,
        sku: {
          $nin: activeSkus,
        },
      });

      await updateProductSummary(product._id);

      console.log(
        `Seeded: ${productData.name} (${variants.length} variants)`
      );
    }

    const totalProducts =
      await Product.countDocuments();

    const totalVariants =
      await ProductVariant.countDocuments();

    console.log("----------------------------------------");
    console.log(
      "Product seed completed successfully"
    );
    console.log(
      `Total products: ${totalProducts}`
    );
    console.log(
      `Total variants: ${totalVariants}`
    );
    console.log("----------------------------------------");
  } catch (error) {
    console.error(
      "Product seed failed:",
      error
    );

    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();

    console.log(
      "MongoDB product seed connection closed"
    );
  }
}

seedProducts();