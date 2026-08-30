import api from "./api.js";

/*
 * EXISTING PRODUCT UPLOAD
 *
 * Preserve the upload-key and multipart workflow.
 */
export async function createAdminProduct({
  adminKey,
  product,
  variants,
  images,
}) {
  const normalizedAdminKey = adminKey?.trim();

  if (!normalizedAdminKey) {
    throw new Error("Admin upload key is required.");
  }

  if (!Array.isArray(images) || images.length === 0) {
    throw new Error("Select at least one product image.");
  }

  const formData = new FormData();

  formData.append(
    "product",
    JSON.stringify(product)
  );

  formData.append(
    "variants",
    JSON.stringify(variants)
  );

  images.forEach((image, index) => {
    if (!(image instanceof File)) {
      throw new Error(
        `Image ${index + 1} is not a valid file.`
      );
    }

    formData.append(
      "images",
      image,
      image.name
    );
  });

  const response = await api.post(
    "/admin/products",
    formData,
    {
      headers: {
        "x-admin-key": normalizedAdminKey,
      },

      timeout: 180000,
    }
  );

  if (!response.data?.success) {
    throw new Error(
      response.data?.message ||
        "The product could not be uploaded."
    );
  }

  return response.data.data;
}

/*
 * DASHBOARD HELPERS
 */

function validateProductId(productId) {
  if (
    typeof productId !== "string" ||
    !/^[a-f\d]{24}$/i.test(productId)
  ) {
    throw new Error("A valid product ID is required.");
  }

  return productId.toLowerCase();
}

function getDashboardData(response, fallbackMessage) {
  if (
    !response.data?.success ||
    !response.data?.data
  ) {
    throw new Error(
      response.data?.message || fallbackMessage
    );
  }

  return response.data.data;
}

function createDashboardError(error, fallbackMessage) {
  const wrappedError = new Error(
    error.response?.data?.message ||
      error.message ||
      fallbackMessage
  );

  // Preserve the HTTP status for conflict and login handling.
  wrappedError.status =
    error.response?.status ||
    error.status ||
    null;

  return wrappedError;
}

/*
 * GET PRODUCT LIST
 *
 * Returns:
 * {
 *   products,
 *   summary,
 *   pagination
 * }
 *
 * Authentication is attached by the shared API client.
 */
export async function getAdminProducts(
  {
    page = 1,
    limit = 12,
    status = "all",
    stock = "all",
    category = "all",
    search = "",
    sort = "newest",
  } = {},
  { signal } = {}
) {
  try {
    const response = await api.get(
      "/admin/products",
      {
        params: {
          page,
          limit,
          status,
          stock,
          category,
          search,
          sort,
        },

        signal,
      }
    );

    return getDashboardData(
      response,
      "Products could not be loaded."
    );
  } catch (error) {
    // Keep cancellation recognizable to the calling page.
    if (error.code === "ERR_CANCELED") {
      throw error;
    }

    throw createDashboardError(
      error,
      "Products could not be loaded."
    );
  }
}

/*
 * GET ONE PRODUCT FOR EDITING
 *
 * Returns:
 * {
 *   product
 * }
 *
 * Includes existing variants and their updatedAt timestamps.
 */
export async function getAdminProductById(
  productId,
  { signal } = {}
) {
  const id = validateProductId(productId);

  try {
    const response = await api.get(
      `/admin/products/${id}`,
      { signal }
    );

    return getDashboardData(
      response,
      "Product details could not be loaded."
    );
  } catch (error) {
    if (error.code === "ERR_CANCELED") {
      throw error;
    }

    throw createDashboardError(
      error,
      "Product details could not be loaded."
    );
  }
}

/*
 * UPDATE PRODUCT / EXISTING VARIANTS
 *
 * Pass the product's original updatedAt timestamp.
 * Each edited variant also needs expectedUpdatedAt.
 *
 * Stock edits additionally require:
 * expectedStock and expectedReservedStock.
 *
 * To archive:
 * product: { status: "archived" }
 *
 * To restore as a draft:
 * product: { status: "draft" }
 *
 * Returns:
 * {
 *   product
 * }
 */
export async function updateAdminProduct(
  productId,
  {
    expectedUpdatedAt,
    product = {},
    variants = [],
  } = {}
) {
  const id = validateProductId(productId);

  if (
    typeof expectedUpdatedAt !== "string" ||
    !expectedUpdatedAt.trim() ||
    !Number.isFinite(
      new Date(expectedUpdatedAt).getTime()
    )
  ) {
    throw new Error(
      "The edit version is missing or invalid. Reload the product."
    );
  }

  if (
    !product ||
    typeof product !== "object" ||
    Array.isArray(product)
  ) {
    throw new Error("Product changes must be an object.");
  }

  if (!Array.isArray(variants)) {
    throw new Error("Variant changes must be an array.");
  }

  try {
    const response = await api.patch(
      `/admin/products/${id}`,
      {
        expectedUpdatedAt,
        product,
        variants,
      }
    );

    return getDashboardData(
      response,
      "The product could not be updated."
    );
  } catch (error) {
    throw createDashboardError(
      error,
      "The product could not be updated."
    );
  }
}