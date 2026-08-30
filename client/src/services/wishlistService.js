import api from "./api.js";

/*
 * =====================================================
 * GET CUSTOMER WISHLIST
 * =====================================================
 */

export async function getMyWishlist({
  page = 1,
  limit = 50,
} = {}) {
  try {
    const response =
      await api.get(
        "/wishlist",
        {
          params: {
            page,
            limit,
          },
        }
      );

    if (!response.data?.success) {
      throw new Error(
        response.data?.message ||
          "Wishlist could not be loaded."
      );
    }

    return (
      response.data?.data || {
        items: [],
        pagination: null,
      }
    );
  } catch (error) {
    throw new Error(
      error.response?.data?.message ||
        error.message ||
        "Wishlist could not be loaded."
    );
  }
}

/*
 * =====================================================
 * ADD PRODUCT
 * =====================================================
 */

export async function addProductToWishlist(
  productId
) {
  const normalizedProductId =
    String(productId || "").trim();

  if (!normalizedProductId) {
    throw new Error(
      "Product ID is required."
    );
  }

  try {
    const response =
      await api.post(
        `/wishlist/${encodeURIComponent(
          normalizedProductId
        )}`
      );

    if (!response.data?.success) {
      throw new Error(
        response.data?.message ||
          "Product could not be saved."
      );
    }

    return response.data;
  } catch (error) {
    throw new Error(
      error.response?.data?.message ||
        error.message ||
        "Product could not be saved to your wishlist."
    );
  }
}

/*
 * =====================================================
 * REMOVE PRODUCT
 * =====================================================
 */

export async function removeProductFromWishlist(
  productId
) {
  const normalizedProductId =
    String(productId || "").trim();

  if (!normalizedProductId) {
    throw new Error(
      "Product ID is required."
    );
  }

  try {
    const response =
      await api.delete(
        `/wishlist/${encodeURIComponent(
          normalizedProductId
        )}`
      );

    if (!response.data?.success) {
      throw new Error(
        response.data?.message ||
          "Product could not be removed."
      );
    }

    return response.data;
  } catch (error) {
    throw new Error(
      error.response?.data?.message ||
        error.message ||
        "Product could not be removed from your wishlist."
    );
  }
}

/*
 * =====================================================
 * CLEAR WISHLIST
 * =====================================================
 */

export async function clearWishlist() {
  try {
    const response =
      await api.delete(
        "/wishlist"
      );

    if (!response.data?.success) {
      throw new Error(
        response.data?.message ||
          "Wishlist could not be cleared."
      );
    }

    return response.data;
  } catch (error) {
    throw new Error(
      error.response?.data?.message ||
        error.message ||
        "Wishlist could not be cleared."
    );
  }
}

/*
 * =====================================================
 * COUNT
 * =====================================================
 */

export async function getWishlistCount() {
  try {
    const response =
      await api.get(
        "/wishlist/count"
      );

    return Number(
      response.data?.data?.count ||
        0
    );
  } catch (error) {
    throw new Error(
      error.response?.data?.message ||
        error.message ||
        "Wishlist count could not be loaded."
    );
  }
}