import "dotenv/config";

import {
  access,
  readFile,
} from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import mongoose from "mongoose";

import connectDB from "../src/config/db.js";

import Category from "../src/models/Category.js";
import Product from "../src/models/Product.js";
import ProductVariant from "../src/models/ProductVariant.js";

import {
  deleteCloudinaryImage,
  uploadImageBuffer,
} from "../src/utils/cloudinaryUpload.js";

const SCRIPT_DIRECTORY =
path.dirname(
    fileURLToPath(
        import.meta.url
    )
);
const SERVER_DIRECTORY =
path.resolve(
    SCRIPT_DIRECTORY,
    ".."
);
const DATA_FILE =
  path.join(
    SERVER_DIRECTORY,
    "data",
    "bulk-products.json"
  );

const IMAGE_DIRECTORY =
  path.join(
    SERVER_DIRECTORY,
    "data",
    "bulk-images"
  );

const APPLY_IMPORT =
  process.argv.includes("--apply");

const MIME_TYPES = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".avif":"image/avif",
};

const PRODUCT_STATUSES =
  new Set([
    "draft",
    "published",
    "archived",
  ]);

function createImportError(message) {
  const error = new Error(message);

  error.isImportError = true;

  return error;
}

function normalizeText(value) {
  return String(value || "").trim();
}

function normalizeSlug(value) {
  return normalizeText(value)
    .toLowerCase()
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function getImagePath(filename) {
  const normalizedFilename =
    normalizeText(filename);

  if (!normalizedFilename) {
    throw createImportError(
      "An image filename is missing."
    );
  }

  /*
   * Images must be directly inside bulk-images.
   * This prevents accidental path traversal.
   */
  if (
    path.basename(normalizedFilename) !==
    normalizedFilename
  ) {
    throw createImportError(
      `Invalid image filename: ${normalizedFilename}`
    );
  }

  const extension =
    path.extname(normalizedFilename)
      .toLowerCase();

  const mimeType =
    MIME_TYPES[extension];

  if (!mimeType) {
    throw createImportError(
      [
        `Unsupported image file: ${normalizedFilename}.`,
        "Only JPG, JPEG, PNG,AVIF and WebP are allowed.",
      ].join(" ")
    );
  }

  return {
    filename: normalizedFilename,

    absolutePath:
      path.join(
        IMAGE_DIRECTORY,
        normalizedFilename
      ),

    mimeType,
  };
}

function validateNonNegativeNumber(
  value,
  label
) {
  const number = Number(value);

  if (
    !Number.isFinite(number) ||
    number < 0
  ) {
    throw createImportError(
      `${label} must be a non-negative number.`
    );
  }

  return number;
}

function validateWholeNumber(
  value,
  label
) {
  const number =
    validateNonNegativeNumber(
      value,
      label
    );

  if (!Number.isInteger(number)) {
    throw createImportError(
      `${label} must be a whole number.`
    );
  }

  return number;
}

function validateVariant(
  variant,
  productName
) {
  const sku =
    normalizeText(variant?.sku)
      .toUpperCase();

  if (!sku) {
    throw createImportError(
      `${productName} contains a variant without an SKU.`
    );
  }

  const colorName =
    normalizeText(
      variant?.color?.name
    );

  if (!colorName) {
    throw createImportError(
      `${productName} / ${sku}: colour name is required.`
    );
  }

  const colorHex =
    normalizeText(
      variant?.color?.hex
    ).toUpperCase();

  if (
    !/^#[0-9A-F]{6}$/.test(
      colorHex
    )
  ) {
    throw createImportError(
      `${productName} / ${sku}: colour hex must use a value such as #4169E1.`
    );
  }

  const size =
    normalizeText(variant?.size)
      .toUpperCase();

  if (!size) {
    throw createImportError(
      `${productName} / ${sku}: size is required.`
    );
  }

  const price =
    validateNonNegativeNumber(
      variant.price,
      `${productName} / ${sku}: price`
    );

  const compareAtPrice =
    validateNonNegativeNumber(
      variant.compareAtPrice ?? 0,
      `${productName} / ${sku}: original price`
    );

  if (
    compareAtPrice > 0 &&
    compareAtPrice < price
  ) {
    throw createImportError(
      `${productName} / ${sku}: original price must be zero or at least the selling price.`
    );
  }

  const costPrice =
    validateNonNegativeNumber(
      variant.costPrice ?? 0,
      `${productName} / ${sku}: cost price`
    );

  const stock =
    validateWholeNumber(
      variant.stock,
      `${productName} / ${sku}: stock`
    );

  const lowStockThreshold =
    validateWholeNumber(
      variant.lowStockThreshold ?? 5,
      `${productName} / ${sku}: low-stock threshold`
    );

  const weightGrams =
    validateNonNegativeNumber(
      variant.weightGrams ?? 0,
      `${productName} / ${sku}: weight`
    );

  const imageFiles =
    Array.isArray(
      variant.imageFiles
    )
      ? variant.imageFiles.map(
          normalizeText
        )
      : [];

  return {
    sku,

    color: {
      name: colorName,
      slug:
        normalizeSlug(
          variant.color.slug ||
            colorName
        ),
      hex: colorHex,
    },

    size,
    price,
    compareAtPrice,
    costPrice,
    stock,

    /*
     * Bulk imports must never begin
     * with reserved customer stock.
     */
    reservedStock: 0,

    lowStockThreshold,
    weightGrams,

    barcode:
      normalizeText(
        variant.barcode
      ),

    active:
      variant.active !== false,

    imageFiles,
  };
}

async function validateProduct(
  productData,
  fileSlugs,
  fileSkus
) {
  const productName =
    normalizeText(
      productData?.name
    );

  if (!productName) {
    throw createImportError(
      "Every product requires a name."
    );
  }

  const slug =
    normalizeSlug(
      productData.slug ||
        productName
    );

  if (!slug) {
    throw createImportError(
      `${productName}: a valid slug is required.`
    );
  }

  if (fileSlugs.has(slug)) {
    throw createImportError(
      `${productName}: duplicate slug "${slug}" exists in the JSON file.`
    );
  }

  fileSlugs.add(slug);

  const existingProduct =
    await Product.findOne({
      slug,
    })
      .select("_id name slug")
      .lean();

  if (existingProduct) {
    return{
      skipped: true,
      productName,
      slug,
      reason:
      `Slug "${slug}"already exist in MongoDB.`,
    };
  }

  const status =
    normalizeText(
      productData.status ||
        "draft"
    ).toLowerCase();

  if (
    !PRODUCT_STATUSES.has(status)
  ) {
    throw createImportError(
      `${productName}: invalid status "${status}".`
    );
  }

  const categoryPaths =
    Array.isArray(
      productData.categoryPaths
    )
      ? [
          ...new Set(
            productData.categoryPaths
              .map(normalizeText)
              .filter(Boolean)
          ),
        ]
      : [];

  if (
    categoryPaths.length === 0
  ) {
    throw createImportError(
      `${productName}: select at least one category path.`
    );
  }

  const primaryCategoryPath =
    normalizeText(
      productData.primaryCategoryPath
    );

  if (
    !primaryCategoryPath ||
    !categoryPaths.includes(
      primaryCategoryPath
    )
  ) {
    throw createImportError(
      `${productName}: the primary category must be included in categoryPaths.`
    );
  }

  const categories =
    await Category.find({
      path: {
        $in: categoryPaths,
      },

      isActive: true,
    })
      .select("_id path")
      .lean();

  const categoryMap =
    new Map(
      categories.map(
        (category) => [
          category.path,
          category,
        ]
      )
    );

  const missingCategories =
    categoryPaths.filter(
      (categoryPath) =>
        !categoryMap.has(
          categoryPath
        )
    );

  if (
    missingCategories.length > 0
  ) {
    throw createImportError(
      [
        `${productName}: category paths were not found:`,
        missingCategories.join(", "),
      ].join(" ")
    );
  }

  const images =
    Array.isArray(
      productData.images
    )
      ? productData.images
      : [];

  if (images.length === 0) {
    throw createImportError(
      `${productName}: add at least one image.`
    );
  }

  if (images.length > 8) {
    throw createImportError(
      `${productName}: a maximum of 8 images is allowed.`
    );
  }

  const normalizedImages = [];
  const imageFilenames =
    new Set();

  for (
    let index = 0;
    index < images.length;
    index += 1
  ) {
    const imageData =
      images[index];

    const image =
      getImagePath(
        imageData?.file
      );

    if (
      imageFilenames.has(
        image.filename
      )
    ) {
      throw createImportError(
        `${productName}: duplicate image "${image.filename}".`
      );
    }

    imageFilenames.add(
      image.filename
    );

    try {
      await access(
        image.absolutePath
      );
    } catch {
      throw createImportError(
        `${productName}: image file was not found: ${image.filename}`
      );
    }

    normalizedImages.push({
      ...image,

      alt:
        normalizeText(
          imageData?.alt
        ) ||
        productName,

      isPrimary:
        Boolean(
          imageData?.isPrimary
        ),

      displayOrder: index,
    });
  }

  const primaryCount =
    normalizedImages.filter(
      (image) =>
        image.isPrimary
    ).length;

  if (primaryCount > 1) {
    throw createImportError(
      `${productName}: only one image can be primary.`
    );
  }

  if (primaryCount === 0) {
    normalizedImages[0].isPrimary =
      true;
  }

  const variants =
    Array.isArray(
      productData.variants
    )
      ? productData.variants
      : [];

  if (variants.length === 0) {
    throw createImportError(
      `${productName}: add at least one variant.`
    );
  }

  const normalizedVariants =
    variants.map((variant) =>
      validateVariant(
        variant,
        productName
      )
    );

  for (
    const variant of
    normalizedVariants
  ) {
    if (
      fileSkus.has(
        variant.sku
      )
    ) {
      throw createImportError(
        `${productName}: duplicate SKU "${variant.sku}" exists in the JSON file.`
      );
    }

    fileSkus.add(
      variant.sku
    );

    for (
      const imageFilename of
      variant.imageFiles
    ) {
      if (
        !imageFilenames.has(
          imageFilename
        )
      ) {
        throw createImportError(
          `${productName} / ${variant.sku}: imageFiles references missing image "${imageFilename}".`
        );
      }
    }
  }

  const existingVariant =
    await ProductVariant.findOne({
      sku: {
        $in:
          normalizedVariants.map(
            (variant) =>
              variant.sku
          ),
      },
    })
      .select("sku")
      .lean();

  if (existingVariant) {
    throw createImportError(
      [
        `${productName}: SKU "${existingVariant.sku}" already exists in MongoDB.`,
        "The importer will not overwrite it.",
      ].join(" ")
    );
  }

  return {
    productName,
    slug,
    status,

    categoryIds:
      categoryPaths.map(
        (categoryPath) =>
          categoryMap.get(
            categoryPath
          )._id
      ),

    primaryCategoryId:
      categoryMap.get(
        primaryCategoryPath
      )._id,

    images:
      normalizedImages,

    variants:
      normalizedVariants,
  };
}

async function uploadProductImages(
  validatedProduct
) {
  const uploadedImages = [];

  try {
    for (
      const image of
      validatedProduct.images
    ) {
      const buffer =
        await readFile(
          image.absolutePath
        );

      const uploaded =
        await uploadImageBuffer(
          buffer,
          {
            folder:
              "elegance/products",

            publicId:
              `${validatedProduct.slug}-${path.parse(
                image.filename
              ).name}`,

            mimeType:
              image.mimeType,
          }
        );

      uploadedImages.push({
        filename:
          image.filename,

        type: "image",

        url:
          uploaded.url,

        publicId:
          uploaded.publicId,

        alt:
          image.alt,

        displayOrder:
          image.displayOrder,

        isPrimary:
          image.isPrimary,
      });
    }

    return uploadedImages;
  } catch (error) {
    await Promise.all(
      uploadedImages.map(
        (image) =>
          deleteCloudinaryImage(
            image.publicId
          )
      )
    );

    throw error;
  }
}

async function cleanupUploadedImages(
  uploadedImages
) {
  await Promise.all(
    uploadedImages.map(
      (image) =>
        deleteCloudinaryImage(
          image.publicId
        )
    )
  );
}

async function createProduct(
  productData,
  validatedProduct
) {
  const uploadedImages =
    await uploadProductImages(
      validatedProduct
    );

  const uploadedImageMap =
    new Map(
      uploadedImages.map(
        (image) => [
          image.filename,
          image,
        ]
      )
    );

  const session =
    await mongoose.startSession();

  try {
    await session.withTransaction(
      async () => {
        const {
          categoryPaths,
          primaryCategoryPath,
          images,
          variants,
          ...productFields
        } = productData;

        const [product] =
          await Product.create(
            [
              {
                ...productFields,

                slug:
                  validatedProduct.slug,

                status:
                  validatedProduct.status,

                categories:
                  validatedProduct.categoryIds,

                primaryCategory:
                  validatedProduct.primaryCategoryId,

                media:
                  uploadedImages.map(
                    ({
                      filename,
                      ...media
                    }) => media
                  ),
              },
            ],
            {
              session,
            }
          );

        const variantDocuments =
          validatedProduct.variants.map(
            (variant) => {
              const {
                imageFiles,
                ...variantFields
              } = variant;

              return {
                ...variantFields,

                product:
                  product._id,

                images:
                  imageFiles.map(
                    (filename) => {
                      const image =
                        uploadedImageMap.get(
                          filename
                        );

                      return {
                        url:
                          image.url,

                        publicId:
                          image.publicId,

                        alt:
                          image.alt,
                      };
                    }
                  ),
              };
            }
          );

        await ProductVariant.create(
          variantDocuments,
          {
            session,
            ordered:true,
          }
        );

        await Product.refreshVariantSummary(
          product._id,
          {
            session,
          }
        );
      }
    );
  } catch (error) {
    await cleanupUploadedImages(
      uploadedImages
    );

    throw error;
  } finally {
    await session.endSession();
  }
}

async function readBulkFile() {
  const fileContent =
    await readFile(
      DATA_FILE,
      "utf8"
    );

  let parsed;

  try {
    parsed =
      JSON.parse(fileContent);
  } catch (error) {
    throw createImportError(
      `bulk-products.json is invalid: ${error.message}`
    );
  }

  if (
    !Array.isArray(
      parsed?.products
    ) ||
    parsed.products.length === 0
  ) {
    throw createImportError(
      "bulk-products.json must contain a non-empty products array."
    );
  }

  return parsed.products;
}

async function importProducts() {
  let databaseConnected =
    false;

  try {
    const products =
      await readBulkFile();

    await connectDB();

    databaseConnected =
      true;

    console.log("");
    console.log(
      APPLY_IMPORT
        ? "BULK PRODUCT IMPORT"
        : "BULK PRODUCT DRY RUN"
    );
    console.log(
      "=============================="
    );

    if (!APPLY_IMPORT) {
      console.log(
        "No MongoDB or Cloudinary data will be created."
      );
    }

    const fileSlugs =
      new Set();

    const fileSkus =
      new Set();

    const validatedProducts =
      [];

    for (
      const productData of
      products
    ) {
      const validated =
        await validateProduct(
          productData,
          fileSlugs,
          fileSkus
        );

      if (validated.skipped){
        console.log(
          `Skipped existing: ${validated.productName} (${validated.reason})`
        );
        continue;
      }  
      validatedProducts.push({
        productData,
        validated,
      });
      console.log(
        `Validated: ${validated.productName} (${validated.variants.length} variants, ${validated.images.length} images)`
      );
    }

    console.log(
      "=============================="
    );

    if (!APPLY_IMPORT) {
      console.log(
        `${validatedProducts.length} products passed validation.`
      );

      console.log(
        "Run again with --apply to create them."
      );

      return;
    }

    let successCount = 0;
    let failureCount = 0;

    for (
      const {
        productData,
        validated,
      } of validatedProducts
    ) {
      try {
        console.log("");
        console.log(
          `Importing: ${validated.productName}`
        );

        await createProduct(
          productData,
          validated
        );

        successCount += 1;

        console.log(
          `Imported successfully: ${validated.productName}`
        );
      } catch (error) {
        failureCount += 1;

        console.error(
          `Import failed: ${validated.productName}`
        );

        console.error(
          error?.message ||
            error
        );
      }
    }

    console.log("");
    console.log(
      "=============================="
    );

    console.log(
      `Imported: ${successCount}`
    );

    console.log(
      `Failed: ${failureCount}`
    );

    if (failureCount > 0) {
      process.exitCode = 1;
    }
  } catch (error) {
    console.error("");
    console.error(
      "Bulk import stopped:"
    );

    console.error(
      error?.message ||
        error
    );

    process.exitCode = 1;
  } finally {
    if (
      databaseConnected &&
      mongoose.connection.readyState !==
        0
    ) {
      await mongoose.disconnect();

      console.log(
        "MongoDB connection closed."
      );
    }
  }
}

importProducts();