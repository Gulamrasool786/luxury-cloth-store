import mongoose from "mongoose";

import Category from "../models/Category.js";
import Product from "../models/Product.js";
import ProductVariant from "../models/ProductVariant.js";

import {
  deleteCloudinaryImage,
  uploadImageBuffer,
} from "../utils/cloudinaryUpload.js";

/*
 * EXISTING PRODUCT CREATION HELPERS
 * Formatting shortened; existing creation logic preserved.
 */

function normalizeText(value) {
  return typeof value === "string" ? value.trim() : "";
}

function slugify(value) {
  return normalizeText(value)
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .replace(/-{2,}/g, "-");
}

function parseJsonField(value, fieldName) {
  if (typeof value === "object" && value !== null) {
    return value;
  }

  if (typeof value !== "string") {
    throw new Error(`${fieldName} must be valid JSON.`);
  }

  try {
    return JSON.parse(value);
  } catch {
    throw new Error(`${fieldName} contains invalid JSON.`);
  }
}

function normalizeStringArray(value) {
  if (!Array.isArray(value)) {
    return [];
  }

  return [
    ...new Set(
      value
        .map((item) => normalizeText(item).toLowerCase())
        .filter(Boolean)
    ),
  ];
}

function normalizeBoolean(value) {
  return (
    value === true ||
    value === "true" ||
    value === 1 ||
    value === "1"
  );
}

function normalizeNumber(value, fallback = 0) {
  const number = Number(value);
  return Number.isFinite(number) ? number : fallback;
}

function normalizeImageIndexes(value) {
  if (!Array.isArray(value)) {
    return [];
  }

  return [...new Set(value.map((item) => Number(item)))];
}

function validateImageIndexes({
  indexes,
  fileCount,
  fieldName,
  allowEmpty = true,
}) {
  if (!Array.isArray(indexes)) {
    throw new Error(`${fieldName} must be an array of image indexes.`);
  }

  if (!allowEmpty && indexes.length === 0) {
    throw new Error(`${fieldName} must contain at least one image index.`);
  }

  indexes.forEach((index) => {
    if (
      !Number.isInteger(index) ||
      index < 0 ||
      index >= fileCount
    ) {
      throw new Error(
        `${fieldName} contains an invalid image index: ${index}.`
      );
    }
  });
}

function validateProductInput(productData, variants, fileCount) {
  if (
    !productData ||
    typeof productData !== "object" ||
    Array.isArray(productData)
  ) {
    throw new Error("Product data must be a valid object.");
  }

  if (!normalizeText(productData.name)) {
    throw new Error("Product name is required.");
  }

  if (normalizeText(productData.shortDescription).length < 10) {
    throw new Error(
      "Short description must contain at least 10 characters."
    );
  }

  if (normalizeText(productData.description).length < 30) {
    throw new Error(
      "Full product description must contain at least 30 characters."
    );
  }

  if (normalizeStringArray(productData.genders).length === 0) {
    throw new Error("Select at least one gender.");
  }

  if (normalizeStringArray(productData.ageGroups).length === 0) {
    throw new Error("Select at least one age group.");
  }

  if (!Array.isArray(variants) || variants.length === 0) {
    throw new Error("Create at least one product variant.");
  }

  if (!Number.isInteger(fileCount) || fileCount <= 0) {
    throw new Error("Upload at least one real product image.");
  }

  const productMediaIndexes =
    productData.mediaImageIndexes === undefined
      ? Array.from({ length: fileCount }, (_, index) => index)
      : normalizeImageIndexes(productData.mediaImageIndexes);

  validateImageIndexes({
    indexes: productMediaIndexes,
    fileCount,
    fieldName: "Product mediaImageIndexes",
    allowEmpty: false,
  });

  if (
    productData.primaryImageIndex !== undefined &&
    productData.primaryImageIndex !== null &&
    productData.primaryImageIndex !== ""
  ) {
    const primaryImageIndex = Number(productData.primaryImageIndex);

    validateImageIndexes({
      indexes: [primaryImageIndex],
      fileCount,
      fieldName: "Product primaryImageIndex",
      allowEmpty: false,
    });

    if (!productMediaIndexes.includes(primaryImageIndex)) {
      throw new Error(
        "Product primaryImageIndex must also exist in mediaImageIndexes."
      );
    }
  }

  const seenSkus = new Set();
  const seenCombinations = new Set();

  variants.forEach((variant, index) => {
    const position = index + 1;

    if (
      !variant ||
      typeof variant !== "object" ||
      Array.isArray(variant)
    ) {
      throw new Error(`Variant ${position} must be a valid object.`);
    }

    const sku = normalizeText(variant.sku).toUpperCase();

    if (!sku) {
      throw new Error(`SKU is required for variant ${position}.`);
    }

    if (seenSkus.has(sku)) {
      throw new Error(`Duplicate SKU "${sku}" exists in this product.`);
    }

    seenSkus.add(sku);

    const colorName = normalizeText(variant.color?.name);

    if (!colorName) {
      throw new Error(`Colour name is required for variant ${position}.`);
    }

    const colorSlug = slugify(
      normalizeText(variant.color?.slug) || colorName
    );

    if (!colorSlug) {
      throw new Error(
        `A valid colour slug is required for variant ${position}.`
      );
    }

    const size = normalizeText(variant.size).toUpperCase();

    if (!size) {
      throw new Error(`Size is required for variant ${position}.`);
    }

    const combinationKey = `${colorSlug}::${size}`;

    if (seenCombinations.has(combinationKey)) {
      throw new Error(
        `Duplicate colour/size combination "${colorName} / ${size}" exists in this product.`
      );
    }

    seenCombinations.add(combinationKey);

    const price = normalizeNumber(variant.price, -1);

    if (price < 0) {
      throw new Error(`A valid price is required for variant ${position}.`);
    }

    const compareAtPrice = normalizeNumber(variant.compareAtPrice, 0);

    if (
      compareAtPrice < 0 ||
      (compareAtPrice > 0 && compareAtPrice < price)
    ) {
      throw new Error(
        `Comparison price must be zero or greater than/equal to the selling price for variant ${position}.`
      );
    }

    const costPrice = normalizeNumber(variant.costPrice, 0);

    if (costPrice < 0) {
      throw new Error(
        `Cost price cannot be negative for variant ${position}.`
      );
    }

    const stock = normalizeNumber(variant.stock, -1);

    if (stock < 0 || !Number.isInteger(stock)) {
      throw new Error(
        `Stock must be a non-negative whole number for variant ${position}.`
      );
    }

    const lowStockThreshold = normalizeNumber(
      variant.lowStockThreshold,
      5
    );

    if (
      lowStockThreshold < 0 ||
      !Number.isInteger(lowStockThreshold)
    ) {
      throw new Error(
        `Low-stock threshold must be a non-negative whole number for variant ${position}.`
      );
    }

    const weightGrams = normalizeNumber(variant.weightGrams, 0);

    if (weightGrams < 0) {
      throw new Error(
        `Weight cannot be negative for variant ${position}.`
      );
    }

    const imageIndexes = normalizeImageIndexes(variant.imageIndexes);

    validateImageIndexes({
      indexes: imageIndexes,
      fileCount,
      fieldName: `Variant ${position} imageIndexes`,
    });
  });
}

async function resolveCategories(productData) {
  const rawCategoryIds = Array.isArray(productData.categoryIds)
    ? productData.categoryIds
        .map((value) => normalizeText(String(value || "")))
        .filter(Boolean)
    : [];

  const invalidCategoryId = rawCategoryIds.find(
    (value) => !mongoose.isValidObjectId(value)
  );

  if (invalidCategoryId) {
    throw new Error(`Category ID "${invalidCategoryId}" is invalid.`);
  }

  const categoryIds = [...new Set(rawCategoryIds)];

  const categoryPaths = [
    ...new Set(
      Array.isArray(productData.categoryPaths)
        ? productData.categoryPaths.map(normalizeText).filter(Boolean)
        : []
    ),
  ];

  if (categoryIds.length === 0 && categoryPaths.length === 0) {
    throw new Error("Select at least one product category.");
  }

  const queryParts = [];

  if (categoryIds.length > 0) {
    queryParts.push({ _id: { $in: categoryIds } });
  }

  if (categoryPaths.length > 0) {
    queryParts.push({ path: { $in: categoryPaths } });
  }

  const categories = await Category.find({
    $or: queryParts,
  }).select("_id name slug path");

  const foundIds = new Set(
    categories.map((category) => String(category._id))
  );

  const foundPaths = new Set(
    categories.map((category) => category.path).filter(Boolean)
  );

  const missingCategoryId = categoryIds.find(
    (categoryId) => !foundIds.has(categoryId)
  );

  if (missingCategoryId) {
    throw new Error(
      `Category ID "${missingCategoryId}" does not exist.`
    );
  }

  const missingCategoryPath = categoryPaths.find(
    (categoryPath) => !foundPaths.has(categoryPath)
  );

  if (missingCategoryPath) {
    throw new Error(
      `Category path "${missingCategoryPath}" does not exist.`
    );
  }

  let primaryCategory = null;

  if (mongoose.isValidObjectId(productData.primaryCategoryId)) {
    primaryCategory = categories.find(
      (category) =>
        String(category._id) === String(productData.primaryCategoryId)
    );
  }

  if (!primaryCategory && productData.primaryCategoryPath) {
    const primaryPath = normalizeText(productData.primaryCategoryPath);

    primaryCategory = categories.find(
      (category) => category.path === primaryPath
    );
  }

  if (!primaryCategory) {
    primaryCategory = categories[0];
  }

  return {
    categoryIds: categories.map((category) => category._id),
    primaryCategoryId: primaryCategory._id,
  };
}

function getProductMediaIndexes(productData, fileCount) {
  if (productData.mediaImageIndexes === undefined) {
    return Array.from({ length: fileCount }, (_, index) => index);
  }

  return normalizeImageIndexes(productData.mediaImageIndexes);
}

function buildProductMedia({ productData, uploadedImages }) {
  const mediaIndexes = getProductMediaIndexes(
    productData,
    uploadedImages.length
  );

  const requestedPrimaryIndex =
    productData.primaryImageIndex === undefined ||
    productData.primaryImageIndex === null ||
    productData.primaryImageIndex === ""
      ? null
      : Number(productData.primaryImageIndex);

  const primaryImageIndex =
    requestedPrimaryIndex !== null &&
    mediaIndexes.includes(requestedPrimaryIndex)
      ? requestedPrimaryIndex
      : mediaIndexes[0];

  return mediaIndexes.map((fileIndex, displayOrder) => {
    const image = uploadedImages[fileIndex];

    const altFromArray = Array.isArray(productData.imageAlts)
      ? normalizeText(productData.imageAlts[fileIndex])
      : "";

    return {
      type: "image",
      url: image.url,
      publicId: image.publicId,
      alt:
        altFromArray ||
        normalizeText(productData.imageAlt) ||
        `${productData.name} image ${displayOrder + 1}`,
      displayOrder,
      isPrimary: fileIndex === primaryImageIndex,
    };
  });
}

function buildVariantDocuments({
  variants,
  productId,
  productName,
  uploadedImages,
}) {
  return variants.map((variant) => {
    const colorName = normalizeText(variant.color?.name);
    const size = normalizeText(variant.size).toUpperCase();
    const imageIndexes = normalizeImageIndexes(variant.imageIndexes);

    const variantImages = imageIndexes.map((fileIndex) => {
      const image = uploadedImages[fileIndex];

      return {
        url: image.url,
        publicId: image.publicId,
        alt:
          normalizeText(variant.imageAlt) ||
          `${productName} - ${colorName} - ${size}`,
      };
    });

    return {
      product: productId,
      sku: normalizeText(variant.sku).toUpperCase(),

      color: {
        name: colorName,
        slug: normalizeText(variant.color?.slug) || slugify(colorName),
        hex:
          normalizeText(variant.color?.hex).toUpperCase() ||
          "#D6D3D1",
      },

      size,
      price: normalizeNumber(variant.price),
      compareAtPrice: Math.max(normalizeNumber(variant.compareAtPrice), 0),
      costPrice: Math.max(normalizeNumber(variant.costPrice), 0),
      stock: Math.max(Math.trunc(normalizeNumber(variant.stock)), 0),
      reservedStock: 0,

      lowStockThreshold: Math.max(
        Math.trunc(normalizeNumber(variant.lowStockThreshold, 5)),
        0
      ),

      barcode: normalizeText(variant.barcode),
      weightGrams: Math.max(normalizeNumber(variant.weightGrams, 0), 0),
      images: variantImages,

      active:
        variant.active === undefined
          ? true
          : normalizeBoolean(variant.active),
    };
  });
}

async function uploadProductImages({
  files,
  productSlug,
  uploadedImages,
}) {
  console.log(
    "Starting Cloudinary upload:",
    files.map((file) => ({
      name: file.originalname,
      type: file.mimetype,
      sizeMB: Number((file.size / (1024 * 1024)).toFixed(2)),
    }))
  );

  for (let index = 0; index < files.length; index += 1) {
    const file = files[index];

    console.log(
      `Uploading image ${index + 1}/${files.length}: ${file.originalname}`
    );

    const uploadResult = await uploadImageBuffer(file.buffer, {
      folder: "elegance/products",
      publicId: `${productSlug}-${index + 1}`,
      mimeType: file.mimetype,
    });

    uploadedImages.push({
      ...uploadResult,
      originalName: file.originalname,
      fileIndex: index,
    });

    console.log(
      `Image ${index + 1}/${files.length} uploaded successfully.`
    );
  }

  console.log(
    `Cloudinary upload complete: ${uploadedImages.length} image(s)`
  );
}

async function cleanupUploadedImages(uploadedImages) {
  if (uploadedImages.length === 0) {
    return;
  }

  console.log(
    `Cleaning up ${uploadedImages.length} uploaded Cloudinary image(s).`
  );

  await Promise.allSettled(
    uploadedImages
      .filter((image) => normalizeText(image.publicId))
      .map((image) => deleteCloudinaryImage(image.publicId))
  );
}

function getErrorStatusCode(error) {
  const message = String(error?.message || "").toLowerCase();

  if (
    error?.name === "ValidationError" ||
    error?.name === "CastError"
  ) {
    return 400;
  }

  if (
    error?.code === 11000 ||
    message.includes("duplicate") ||
    message.includes("already exists")
  ) {
    return 409;
  }

  if (
    message.includes("required") ||
    message.includes("select at least") ||
    message.includes("valid json") ||
    message.includes("invalid json") ||
    message.includes("valid price") ||
    message.includes("stock must") ||
    message.includes("whole number") ||
    message.includes("comparison price") ||
    message.includes("image index") ||
    message.includes("does not exist") ||
    message.includes("is invalid")
  ) {
    return 400;
  }

  if (
    message.includes("timeout") ||
    message.includes("timed out") ||
    error?.code === "ETIMEDOUT"
  ) {
    return 504;
  }

  if (
    error?.http_code &&
    Number.isInteger(error.http_code) &&
    error.http_code >= 400 &&
    error.http_code <= 599
  ) {
    return error.http_code;
  }

  return 500;
}

function createSafeErrorLog(error) {
  return {
    name: error?.name,
    message: error?.message,
    code: error?.code,
    httpCode: error?.http_code,
    stack:
      process.env.NODE_ENV === "development"
        ? error?.stack
        : undefined,
  };
}

/*
 * EXISTING CREATE HANDLER
 */

export async function createAdminProduct(request, response) {
  const uploadedImages = [];
  let session = null;
  let transactionCommitted = false;

  try {
    const productData = parseJsonField(request.body.product, "product");
    const variants = parseJsonField(request.body.variants, "variants");
    const files = Array.isArray(request.files) ? request.files : [];

    validateProductInput(productData, variants, files.length);

    const productSlug =
      normalizeText(productData.slug) || slugify(productData.name);

    if (!productSlug) {
      throw new Error("A valid product slug could not be generated.");
 readings    }

    const existingProduct = await Product.exists({
      slug: productSlug,
    });

    if (existingProduct) {
      throw new Error(
        `A product with slug "${productSlug}" already exists.`
      );
    }

    const requestedSkus = variants.map((variant) =>
      normalizeText(variant.sku).toUpperCase()
    );

    const existingSku = await ProductVariant.findOne({
      sku: { $in: requestedSkus },
    }).select("sku");

    if (existingSku) {
      throw new Error(`SKU "${existingSku.sku}" already exists.`);
    }

    const { categoryIds, primaryCategoryId } =
      await resolveCategories(productData);

    await uploadProductImages({
      files,
      productSlug,
      uploadedImages,
    });

    const productMedia = buildProductMedia({
      productData,
      uploadedImages,
    });

    session = await mongoose.startSession();

    let createdProduct = null;
    let createdVariants = [];

    await session.withTransaction(async () => {
      const productId = new mongoose.Types.ObjectId();

      const variantDocuments = buildVariantDocuments({
        variants,
        productId,
        productName: normalizeText(productData.name),
        uploadedImages,
      });

      const brandName =
        normalizeText(productData.brand?.name) ||
        normalizeText(productData.brandName) ||
        "ÉLÉGANCE";

      const collectionName =
        normalizeText(productData.fashionCollection?.name) ||
        normalizeText(productData.collectionName);

      const requestedStatus =
        normalizeText(productData.status).toLowerCase();

      const status = ["draft", "published"].includes(requestedStatus)
        ? requestedStatus
        : "draft";

      const productDocuments = await Product.create(
        [
          {
            _id: productId,
            name: normalizeText(productData.name),
            slug: productSlug,
            shortDescription: normalizeText(productData.shortDescription),
            description: normalizeText(productData.description),

            brand: {
              name: brandName,
              slug: slugify(brandName),
            },

            fashionCollection: collectionName
              ? {
                  name: collectionName,
                  slug: slugify(collectionName),
                }
              : undefined,

            genders: normalizeStringArray(productData.genders),
            ageGroups: normalizeStringArray(productData.ageGroups),
            categories: categoryIds,
            primaryCategory: primaryCategoryId,
            occasions: normalizeStringArray(productData.occasions),
            fabrics: normalizeStringArray(productData.fabrics),
            tags: normalizeStringArray(productData.tags),
            fit: normalizeText(productData.fit),
            pattern: normalizeText(productData.pattern),

            details: {
              neckline: normalizeText(productData.details?.neckline),
              sleeveLength: normalizeText(productData.details?.sleeveLength),
              closure: normalizeText(productData.details?.closure),
              countryOfOrigin:
                normalizeText(productData.details?.countryOfOrigin) ||
                "India",
            },

            careInstructions: Array.isArray(productData.careInstructions)
              ? productData.careInstructions
                  .map(normalizeText)
                  .filter(Boolean)
              : [],

            media: productMedia,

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

            ratings: {
              average: 0,
              count: 0,
            },

            status,
            isFeatured: normalizeBoolean(productData.isFeatured),
            isNewArrival: normalizeBoolean(productData.isNewArrival),
            isBestSeller: normalizeBoolean(productData.isBestSeller),
            isLimitedEdition: normalizeBoolean(productData.isLimitedEdition),

            seo: {
              title:
                normalizeText(productData.seo?.title) ||
                normalizeText(productData.name),

              description:
                normalizeText(productData.seo?.description) ||
                normalizeText(productData.shortDescription),

              keywords: normalizeStringArray(productData.seo?.keywords),
            },

            publishedAt: status === "published" ? new Date() : null,
          },
        ],
        { session }
      );

      createdProduct = productDocuments[0];

      createdVariants = await ProductVariant.insertMany(
        variantDocuments,
        { session }
      );

      const refreshedProduct = await Product.refreshVariantSummary(
        productId,
        { session }
      );

      if (!refreshedProduct) {
        throw new Error(
          "Product variant summaries could not be refreshed."
        );
      }

      createdProduct = refreshedProduct;
    });

    transactionCommitted = true;

    let populatedProduct = null;

    try {
      populatedProduct = await Product.findById(createdProduct._id)
        .populate("categories", "name slug path")
        .populate("primaryCategory", "name slug path");
    } catch (loadError) {
      console.error(
        "Product post-create population failed:",
        createSafeErrorLog(loadError)
      );
    }

    return response.status(201).json({
      success: true,
      message: "Product and variants uploaded successfully.",

      data: {
        product: populatedProduct || createdProduct,
        variants: createdVariants,

        uploadedImages: uploadedImages.map((image) => ({
          fileIndex: image.fileIndex,
          publicId: image.publicId,
          url: image.url,
        })),
      },
    });
  } catch (error) {
    console.error(
      "Admin product creation failed:",
      createSafeErrorLog(error)
    );

    if (!transactionCommitted) {
      await cleanupUploadedImages(uploadedImages);
    }

    const statusCode = getErrorStatusCode(error);

    return response.status(statusCode).json({
      success: false,
      message: error?.message || "The product could not be created.",
    });
  } finally {
    if (session) {
      try {
        await session.endSession();
      } catch (sessionError) {
        console.error(
          "MongoDB session cleanup failed:",
          sessionError.message
        );
      }
    }
  }
}

/*
 * DASHBOARD HELPERS
 */

const DASHBOARD_STATUSES = ["draft", "published", "archived"];

const own = (object, key) =>
  Object.prototype.hasOwnProperty.call(object, key);

function dashboardError(message, statusCode = 400) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

function requireDashboardAdmin(request) {
  if (!request.user) {
    throw dashboardError("Please sign in to continue.", 401);
  }

  if (String(request.user.role).trim().toLowerCase() !== "admin") {
    throw dashboardError("Administrator access is required.", 403);
  }
}

function sendDashboardError(response, error) {
  console.error("Product dashboard error:", createSafeErrorLog(error));

  const status =
    error.statusCode ||
    (error.code === 11000
      ? 409
      : ["ValidationError", "CastError"].includes(error.name)
        ? 400
        : 500);

  return response.status(status).json({
    success: false,

    message:
      error.code === 11000
        ? "The slug, SKU or colour/size combination already exists."
        : status >= 500
          ? "The product operation could not be completed."
          : error.message,
  });
}

function dashboardId(value) {
  if (
    typeof value !== "string" ||
    !/^[a-f\d]{24}$/i.test(value)
  ) {
    throw dashboardError("A valid product or variant ID is required.");
  }

  return value.toLowerCase();
}

function expectedDate(value) {
  if (typeof value !== "string" || !value.trim()) {
    throw dashboardError(
      "The edit version is missing. Reload the product."
    );
  }

  const date = new Date(value);

  if (!Number.isFinite(date.getTime())) {
    throw dashboardError(
      "The edit version is invalid. Reload the product."
    );
  }

  return date;
}

function assertVersion(document, value, label) {
  if (
    new Date(document.updatedAt).getTime() !==
    expectedDate(value).getTime()
  ) {
    throw dashboardError(
      `${label} changed since you opened it. Reload before saving.`,
      409
    );
  }
}

function plainObject(value, label) {
  if (
    !value ||
    typeof value !== "object" ||
    Array.isArray(value)
  ) {
    throw dashboardError(`${label} must be an object.`);
  }

  return value;
}

function allowedKeys(value, keys, label) {
  plainObject(value, label);

  for (const key of Object.keys(value)) {
    if (!keys.includes(key)) {
      throw dashboardError(
        `${label}: unsupported field "${key}".`
      );
    }
  }
}

function editText(value, label) {
  if (typeof value !== "string") {
    throw dashboardError(`${label} must be text.`);
  }

  return value.trim();
}

function editBoolean(value, label) {
  if (typeof value !== "boolean") {
    throw dashboardError(`${label} must be true or false.`);
  }

  return value;
}

function editNumber(value, label, integer = false) {
  if (
    !["number", "string"].includes(typeof value) ||
    String(value).trim() === ""
  ) {
    throw dashboardError(`${label} must be a non-negative number.`);
  }

  const number = Number(value);

  if (
    !Number.isFinite(number) ||
    number < 0 ||
    (integer && !Number.isInteger(number))
  ) {
    throw dashboardError(
      `${label} must be a non-negative ${
        integer ? "whole number" : "number"
      }.`
    );
  }

  return number;
}

function editList(value, label, lowercase = true) {
  if (
    !Array.isArray(value) ||
    value.some((item) => typeof item !== "string")
  ) {
    throw dashboardError(`${label} must be an array of text values.`);
  }

  return [
    ...new Set(
      value
        .map((item) =>
          lowercase ? item.trim().toLowerCase() : item.trim()
        )
        .filter(Boolean)
    ),
  ];
}

function summarizeDashboardVariants(variants) {
  const active = variants.filter(
    (variant) => variant.active !== false
  );

  let minPrice = Infinity;
  let maxPrice = 0;
  let compareAtPrice = 0;
  let hasSale = false;
  let totalStock = 0;
  let availableStock = 0;
  let lowStockCount = 0;

  for (const variant of active) {
    const price = Number(variant.price || 0);
    const comparison = Number(variant.compareAtPrice || 0);

    const available = Math.max(
      Number(variant.stock || 0) -
        Number(variant.reservedStock || 0),
      0
    );

    if (price < minPrice) {
      minPrice = price;
      compareAtPrice = comparison > price ? comparison : 0;
    } else if (price === minPrice && comparison > price) {
      compareAtPrice = Math.max(compareAtPrice, comparison);
    }

    maxPrice = Math.max(maxPrice, price);
    hasSale = hasSale || comparison > price;
    totalStock += Number(variant.stock || 0);
    availableStock += available;

    if (
      available > 0 &&
      available <= Number(variant.lowStockThreshold ?? 5)
    ) {
      lowStockCount += 1;
    }
  }

  return {
    pricing: {
      minPrice: active.length ? minPrice : 0,
      maxPrice,
      compareAtPrice,
      hasSale,
    },

    inventory: {
      totalStock,
      availableStock,
      variantCount: active.length,
    },

    totalVariantCount: variants.length,
    lowStockCount,
  };
}

/*
 * Read live summaries without changing the database.
 */

async function loadDashboardProduct(id, session = null) {
  let query = Product.findById(id)
    .populate("categories", "name path type isActive")
    .populate("primaryCategory", "name path type isActive")
    .lean();

  let variantQuery = ProductVariant.find({ product: id })
    .select("+costPrice")
    .sort({ createdAt: 1, _id: 1 })
    .lean();

  if (session) {
    query = query.session(session);
    variantQuery = variantQuery.session(session);
  }

  const product = await query;

  if (!product) {
    throw dashboardError("Product not found.", 404);
  }

  const variants = await variantQuery;
  const summary = summarizeDashboardVariants(variants);

  return {
    ...product,

    pricing: {
      ...product.pricing,
      ...summary.pricing,
    },

    inventory: summary.inventory,
    totalVariantCount: summary.totalVariantCount,
    lowStockCount: summary.lowStockCount,

    variants: variants.map((variant) => ({
      ...variant,

      availableStock: Math.max(
        Number(variant.stock || 0) -
          Number(variant.reservedStock || 0),
        0
      ),
    })),
  };
}

/*
 * GET ADMIN PRODUCT DETAILS
 */

export async function getAdminProductById(request, response) {
  try {
    requireDashboardAdmin(request);

    const product = await loadDashboardProduct(
      dashboardId(request.params.id)
    );

    return response.status(200).json({
      success: true,
      data: { product },
    });
  } catch (error) {
    return sendDashboardError(response, error);
  }
}

/*
 * GET ADMIN PRODUCT LIST
 *
 * Supported query parameters:
 * page, limit, status, stock, category, search, sort
 *
 * Summary cards reflect the current filters.
 */

export async function getAdminProducts(request, response) {
  try {
    requireDashboardAdmin(request);

    const q = request.query;

    const page = Math.max(
      Number.parseInt(q.page, 10) || 1,
      1
    );

    const limit = Math.min(
      Math.max(Number.parseInt(q.limit, 10) || 12, 1),
      50
    );

    const status = String(q.status || "all");
    const stock = String(q.stock || "all");
    const search = String(q.search || "").trim();

    if (search.length > 100) {
      throw dashboardError(
        "Search must be 100 characters or fewer."
      );
    }

    if (
      status !== "all" &&
      !DASHBOARD_STATUSES.includes(status)
    ) {
      throw dashboardError("Invalid product status.");
    }

    if (
      !["all", "in-stock", "out-of-stock", "low-stock"].includes(stock)
    ) {
      throw dashboardError("Invalid stock filter.");
    }

    const match = {};

    if (status !== "all") {
      match.status = status;
    }

    if (q.category && q.category !== "all") {
      match.categories = new mongoose.Types.ObjectId(
        dashboardId(q.category)
      );
    }

    const pipeline = [
      {
        $match: match,
      },

      {
        $lookup: {
          from: ProductVariant.collection.name,
          let: { productId: "$_id" },

          pipeline: [
            {
              $match: {
                $expr: {
                  $eq: ["$product", "$$productId"],
                },
              },
            },

            {
              $project: {
                sku: 1,
                price: 1,
                stock: 1,
                reservedStock: 1,
                lowStockThreshold: 1,
                active: 1,
              },
            },
          ],

          as: "dashboardVariants",
        },
      },
    ];

    if (search) {
      const regex = new RegExp(
        search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"),
        "i"
      );

      pipeline.push({
        $match: {
          $or: [
            { name: regex },
            { slug: regex },
            { "brand.name": regex },
            { "dashboardVariants.sku": regex },
          ],
        },
      });
    }

    pipeline.push(
      {
        $set: {
          activeVariants: {
            $filter: {
              input: "$dashboardVariants",
              as: "v",

              cond: {
                $ne: [
                  { $ifNull: ["$$v.active", true] },
                  false,
                ],
              },
            },
          },
        },
      },

      {
        $set: {
          activeVariants: {
            $map: {
              input: "$activeVariants",
              as: "v",

              in: {
                $mergeObjects: [
                  "$$v",
                  {
                    available: {
                      $max: [
                        {
                          $subtract: [
                            { $ifNull: ["$$v.stock", 0] },
                            { $ifNull: ["$$v.reservedStock", 0] },
                          ],
                        },
                        0,
                      ],
                    },
                  },
                ],
              },
            },
          },
        },
      },

      {
        $set: {
          "pricing.minPrice": {
            $ifNull: [{ $min: "$activeVariants.price" }, 0],
          },

          "pricing.maxPrice": {
            $ifNull: [{ $max: "$activeVariants.price" }, 0],
          },

          inventory: {
            totalStock: {
              $sum: "$activeVariants.stock",
            },

            availableStock: {
              $sum: "$activeVariants.available",
            },

            variantCount: {
              $size: "$activeVariants",
            },
          },

          totalVariantCount: {
            $size: "$dashboardVariants",
          },

          lowStockCount: {
            $size: {
              $filter: {
                input: "$activeVariants",
                as: "v",

                cond: {
                  $and: [
                    {
                      $gt: ["$$v.available", 0],
                    },
                    {
                      $lte: [
                        "$$v.available",
                        { $ifNull: ["$$v.lowStockThreshold", 5] },
                      ],
                    },
                  ],
                },
              },
            },
          },
        },
      }
    );

    if (stock === "in-stock") {
      pipeline.push({
        $match: {
          "inventory.availableStock": { $gt: 0 },
        },
      });
    }

    if (stock === "out-of-stock") {
      pipeline.push({
        $match: {
          "inventory.availableStock": 0,
        },
      });
    }

    if (stock === "low-stock") {
      pipeline.push({
        $match: {
          lowStockCount: { $gt: 0 },
        },
      });
    }

    const sorts = {
      newest: {
        createdAt: -1,
        _id: -1,
      },

      oldest: {
        createdAt: 1,
        _id: 1,
      },

      name: {
        name: 1,
        _id: 1,
      },

      "price-low": {
        "pricing.minPrice": 1,
        _id: 1,
      },

      "price-high": {
        "pricing.minPrice": -1,
        _id: -1,
      },

      "stock-low": {
        "inventory.availableStock": 1,
        _id: 1,
      },
    };

    const sortName = String(q.sort || "newest");

    if (!own(sorts, sortName)) {
      throw dashboardError("Invalid sort option.");
    }

    pipeline.push({
      $facet: {
        products: [
          { $sort: sorts[sortName] },
          { $skip: (page - 1) * limit },
          { $limit: limit },

          {
            $lookup: {
              from: Category.collection.name,
              localField: "primaryCategory",
              foreignField: "_id",
              as: "categoryInfo",
            },
          },

          {
            $project: {
              name: 1,
              slug: 1,
              status: 1,
              media: 1,
              brand: 1,
              isFeatured: 1,

              "pricing.minPrice": 1,
              "pricing.maxPrice": 1,
              "pricing.currency": 1,

              inventory: 1,
              lowStockCount: 1,
              totalVariantCount: 1,
              createdAt: 1,
              updatedAt: 1,

              primaryCategory: {
                $arrayElemAt: ["$categoryInfo", 0],
              },
            },
          },
        ],

        summary: [
          {
            $group: {
              _id: null,

              totalProducts: {
                $sum: 1,
              },

              published: {
                $sum: {
                  $cond: [
                    { $eq: ["$status", "published"] },
                    1,
                    0,
                  ],
                },
              },

              draft: {
                $sum: {
                  $cond: [
                    { $eq: ["$status", "draft"] },
                    1,
                    0,
                  ],
                },
              },

              archived: {
                $sum: {
                  $cond: [
                    { $eq: ["$status", "archived"] },
                    1,
                    0,
                  ],
                },
              },

              lowStock: {
                $sum: {
                  $cond: [
                    { $gt: ["$lowStockCount", 0] },
                    1,
                    0,
                  ],
                },
              },

              outOfStock: {
                $sum: {
                  $cond: [
                    { $eq: ["$inventory.availableStock", 0] },
                    1,
                    0,
                  ],
                },
              },

              availableUnits: {
                $sum: "$inventory.availableStock",
              },
            },
          },
        ],
      },
    });

    const [result] = await Product.aggregate(pipeline);

    const summary = result?.summary?.[0] || {
      totalProducts: 0,
      published: 0,
      draft: 0,
      archived: 0,
      lowStock: 0,
      outOfStock: 0,
      availableUnits: 0,
    };

    delete summary._id;

    const totalPages = Math.max(
      Math.ceil(summary.totalProducts / limit),
      1
    );

    return response.status(200).json({
      success: true,

      data: {
        products: result?.products || [],
        summary,

        pagination: {
          page,
          limit,
          totalPages,
          totalProducts: summary.totalProducts,
          hasPreviousPage: page > 1,
          hasNextPage: page < totalPages,
        },
      },
    });
  } catch (error) {
    return sendDashboardError(response, error);
  }
}

/*
 * BUILD ALLOWED PRODUCT CHANGES
 *
 * Unspecified fields remain untouched.
 * Image fields, ratings and raw summary fields cannot be edited here.
 */

async function buildDashboardProductChanges(input, current, session) {
  allowedKeys(
    input,
    [
      "name",
      "slug",
      "shortDescription",
      "description",
      "brandName",
      "collectionName",
      "genders",
      "ageGroups",
      "categoryIds",
      "primaryCategoryId",
      "occasions",
      "fabrics",
      "tags",
      "fit",
      "pattern",
      "details",
      "careInstructions",
      "status",
      "isFeatured",
      "isNewArrival",
      "isBestSeller",
      "isLimitedEdition",
      "seo",
    ],
    "Product"
  );

  const changes = {};

  for (const field of [
    "name",
    "shortDescription",
    "description",
    "fit",
    "pattern",
  ]) {
    if (own(input, field)) {
      changes[field] = editText(input[field], field);
    }
  }

  if (own(changes, "name") && !changes.name) {
    throw dashboardError("Product name is required.");
  }

  if (
    own(changes, "shortDescription") &&
    changes.shortDescription.length < 10
  ) {
    throw dashboardError(
      "Short description must contain at least 10 characters."
    );
  }

  if (
    own(changes, "description") &&
    changes.description.length < 30
  ) {
    throw dashboardError(
      "Description must contain at least 30 characters."
    );
  }

  if (own(input, "slug")) {
    changes.slug = slugify(editText(input.slug, "Slug"));

    if (!changes.slug) {
      throw dashboardError("A valid slug is required.");
    }
  }

  if (own(input, "brandName")) {
    const name = editText(input.brandName, "Brand");

    if (!name) {
      throw dashboardError("Brand name is required.");
    }

    changes["brand.name"] = name;
    changes["brand.slug"] = slugify(name);
  }

  if (own(input, "collectionName")) {
    const name = editText(input.collectionName, "Collection");

    changes["fashionCollection.name"] = name;
    changes["fashionCollection.slug"] = slugify(name);
  }

  for (const field of [
    "genders",
    "ageGroups",
    "occasions",
    "fabrics",
    "tags",
    "careInstructions",
  ]) {
    if (own(input, field)) {
      changes[field] = editList(
        input[field],
        field,
        field !== "careInstructions"
      );

      if (
        ["genders", "ageGroups"].includes(field) &&
        !changes[field].length
      ) {
        throw dashboardError(`Select at least one ${field}.`);
      }
    }
  }

  for (const field of [
    "isFeatured",
    "isNewArrival",
    "isBestSeller",
    "isLimitedEdition",
  ]) {
    if (own(input, field)) {
      changes[field] = editBoolean(input[field], field);
    }
  }

  if (own(input, "status")) {
    if (!DASHBOARD_STATUSES.includes(input.status)) {
      throw dashboardError("Invalid product status.");
    }

    changes.status = input.status;

    if (input.status === "published" && !current.publishedAt) {
      changes.publishedAt = new Date();
    }
  }

  if (own(input, "details")) {
    allowedKeys(
      input.details,
      ["neckline", "sleeveLength", "closure", "countryOfOrigin"],
      "Details"
    );

    for (const [key, value] of Object.entries(input.details)) {
      changes[`details.${key}`] = editText(value, key);
    }
  }

  if (own(input, "seo")) {
    allowedKeys(input.seo, ["title", "description"], "SEO");

    for (const [key, value] of Object.entries(input.seo)) {
      changes[`seo.${key}`] = editText(value, key);
    }
  }

  if (
    own(input, "categoryIds") ||
    own(input, "primaryCategoryId")
  ) {
    const ids = own(input, "categoryIds")
      ? editList(input.categoryIds, "Categories", false).map(dashboardId)
      : current.categories.map(String);

    if (!ids.length) {
      throw dashboardError("Select at least one category.");
    }

    const primary = own(input, "primaryCategoryId")
      ? dashboardId(input.primaryCategoryId)
      : String(current.primaryCategory);

    if (!ids.includes(primary)) {
      throw dashboardError(
        "The primary category must be among the selected categories."
      );
    }

    const categories = await Category.find({
      _id: { $in: ids },
    })
      .select("_id isActive")
      .session(session)
      .lean();

    if (categories.length !== ids.length) {
      throw dashboardError(
        "One or more categories no longer exist."
      );
    }

    const existing = new Set(current.categories.map(String));

    if (
      categories.some(
        (category) =>
          category.isActive === false &&
          !existing.has(String(category._id))
      )
    ) {
      throw dashboardError(
        "An inactive category cannot be newly assigned."
      );
    }

    changes.categories = ids;
    changes.primaryCategory = primary;
  }

  return changes;
}

/*
 * UPDATE PRODUCT / EXISTING VARIANTS
 *
 * JSON body:
 * {
 *   expectedUpdatedAt: product.updatedAt,
 *   product: { ...changed product fields },
 *   variants: [
 *     {
 *       _id: variant._id,
 *       expectedUpdatedAt: variant.updatedAt,
 *       ...changed variant fields
 *     }
 *   ]
 * }
 *
 * When stock is changed, also supply:
 * expectedStock and expectedReservedStock.
 *
 * Omitted variants are retained, not deleted.
 * Use active: false to disable an existing variant.
 * Use product.status: "archived" to archive a product.
 */

export async function updateAdminProduct(request, response) {
  let session = null;

  try {
    requireDashboardAdmin(request);

    const id = dashboardId(request.params.id);
    const body = plainObject(request.body, "Request");

    allowedKeys(
      body,
      ["expectedUpdatedAt", "product", "variants"],
      "Request"
    );

    expectedDate(body.expectedUpdatedAt);

    const input =
      body.product === undefined
        ? {}
        : plainObject(body.product, "Product");

    const edits =
      body.variants === undefined
        ? []
        : body.variants;

    if (!Array.isArray(edits) || edits.length > 200) {
      throw dashboardError(
        "Provide no more than 200 variant edits per request."
      );
    }

    if (!Object.keys(input).length && !edits.length) {
      throw dashboardError("No changes were supplied.");
    }

    const seen = new Set();

    for (const edit of edits) {
      allowedKeys(
        edit,
        [
          "_id",
          "expectedUpdatedAt",
          "expectedStock",
          "expectedReservedStock",
          "sku",
          "color",
          "size",
          "price",
          "compareAtPrice",
          "costPrice",
          "stock",
          "lowStockThreshold",
          "barcode",
          "weightGrams",
          "active",
        ],
        "Variant"
      );

      dashboardId(edit._id);
      expectedDate(edit.expectedUpdatedAt);

      if (seen.has(edit._id)) {
        throw dashboardError(
          "The same variant was supplied more than once."
        );
      }

      seen.add(edit._id);
    }

    session = await mongoose.startSession();

    let result;

    await session.withTransaction(async () => {
      const current = await Product.findById(id)
        .session(session)
        .lean();

      if (!current) {
        throw dashboardError("Product not found.", 404);
      }

      assertVersion(
        current,
        body.expectedUpdatedAt,
        "This product"
      );

      const changes = await buildDashboardProductChanges(
        input,
        current,
        session
      );

      for (const edit of edits) {
        const variant = await ProductVariant.findOne({
          _id: edit._id,
          product: id,
        })
          .select("+costPrice")
          .session(session);

        if (!variant) {
          throw dashboardError(
            "A variant was not found on this product.",
            404
          );
        }

        assertVersion(
          variant,
          edit.expectedUpdatedAt,
          `Variant ${variant.sku}`
        );

        if (
          own(edit, "stock") &&
          (
            editNumber(
              edit.expectedStock,
              "Original stock",
              true
            ) !== Number(variant.stock) ||
            editNumber(
              edit.expectedReservedStock,
              "Original reserved stock",
              true
            ) !== Number(variant.reservedStock || 0)
          )
        ) {
          throw dashboardError(
            "Inventory changed since you opened it. Reload before saving stock.",
            409
          );
        }

        for (const field of ["sku", "size", "barcode"]) {
          if (own(edit, field)) {
            variant[field] = editText(edit[field], field);
          }
        }

        if (own(edit, "color")) {
          allowedKeys(
            edit.color,
            ["name", "slug", "hex"],
            "Colour"
          );

          for (const [key, value] of Object.entries(edit.color)) {
            variant.set(
              `color.${key}`,
              editText(value, key)
            );
          }
        }

        for (const field of [
          "price",
          "compareAtPrice",
          "costPrice",
          "stock",
          "lowStockThreshold",
          "weightGrams",
        ]) {
          if (own(edit, field)) {
            variant[field] = editNumber(
              edit[field],
              field,
              ["stock", "lowStockThreshold"].includes(field)
            );
          }
        }

        if (own(edit, "active")) {
          variant.active = editBoolean(edit.active, "Active");
        }

        if (
          own(edit, "stock") &&
          variant.stock < Number(variant.reservedStock || 0)
        ) {
          throw dashboardError(
            "Stock cannot be set below the variant's reserved stock."
          );
        }

        if (
          variant.compareAtPrice > 0 &&
          variant.compareAtPrice < variant.price
        ) {
          throw dashboardError(
            "Comparison price must be zero or at least the selling price."
          );
        }

        /*
         * Preserve IDs, images and reservedStock.
         * Transaction retries recheck the original edit version.
         */
        await variant.save({ session });
      }

      /*
       * Validate changed fields without rerunning image normalization
       * on media that this endpoint does not edit.
       */
      if (Object.keys(changes).length) {
        await Product.findByIdAndUpdate(
          id,
          { $set: changes },
          {
            session,
            runValidators: true,
          }
        );
      }

      const refreshed = await Product.refreshVariantSummary(
        id,
        { session }
      );

      if (!refreshed) {
        throw dashboardError(
          "Product summary could not be refreshed.",
          500
        );
      }

      result = await loadDashboardProduct(id, session);
    });

    return response.status(200).json({
      success: true,
      message: "Product updated successfully.",
      data: {
        product: result,
      },
    });
  } catch (error) {
    return sendDashboardError(response, error);
  } finally {
    if (session) {
      try {
        await session.endSession();
      } catch (error) {
        console.error(
          "Dashboard session cleanup failed:",
          error.message
        );
      }
    }
  }
}