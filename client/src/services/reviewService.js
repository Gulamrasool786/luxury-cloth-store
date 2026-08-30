import api from "./api.js";

function normalizeId(value) {
  return String(
    value || ""
  ).trim();
}

function getErrorMessage(
  error,
  fallback
) {
  return (
    error?.response?.data
      ?.message ||
    error?.message ||
    fallback
  );
}

/*
 * =====================================================
 * PUBLIC PRODUCT REVIEWS
 * =====================================================
 */

export async function getProductReviews(
  productId,
  {
    page = 1,
    limit = 6,
  } = {}
) {
  const id =
    normalizeId(
      productId
    );

  if (!id) {
    throw new Error(
      "Product ID is required."
    );
  }

  try {
    const response =
      await api.get(
        `/products/${encodeURIComponent(
          id
        )}/reviews`,
        {
          params: {
            page,
            limit,
          },
        }
      );

    if (
      !response.data
        ?.success
    ) {
      throw new Error(
        response.data
          ?.message ||
          "Reviews could not be loaded."
      );
    }

    return (
      response.data
        ?.data || {}
    );
  } catch (error) {
    throw new Error(
      getErrorMessage(
        error,
        "Reviews could not be loaded."
      )
    );
  }
}

/*
 * =====================================================
 * REVIEW ELIGIBILITY
 * =====================================================
 */

export async function getReviewEligibility(
  productId
) {
  const id =
    normalizeId(
      productId
    );

  if (!id) {
    throw new Error(
      "Product ID is required."
    );
  }

  try {
    const response =
      await api.get(
        `/products/${encodeURIComponent(
          id
        )}/reviews/eligibility`
      );

    if (
      !response.data
        ?.success
    ) {
      throw new Error(
        response.data
          ?.message ||
          "Review eligibility could not be checked."
      );
    }

    return (
      response.data
        ?.data || {}
    );
  } catch (error) {
    throw new Error(
      getErrorMessage(
        error,
        "Review eligibility could not be checked."
      )
    );
  }
}

/*
 * =====================================================
 * CREATE
 * =====================================================
 */

export async function createProductReview(
  productId,
  reviewData
) {
  const id =
    normalizeId(
      productId
    );

  if (!id) {
    throw new Error(
      "Product ID is required."
    );
  }

  try {
    const response =
      await api.post(
        `/products/${encodeURIComponent(
          id
        )}/reviews`,
        reviewData
      );

    if (
      !response.data
        ?.success
    ) {
      throw new Error(
        response.data
          ?.message ||
          "Review could not be submitted."
      );
    }

    return response.data;
  } catch (error) {
    throw new Error(
      getErrorMessage(
        error,
        "Review could not be submitted."
      )
    );
  }
}

/*
 * =====================================================
 * UPDATE
 * =====================================================
 */

export async function updateProductReview(
  reviewId,
  reviewData
) {
  const id =
    normalizeId(
      reviewId
    );

  if (!id) {
    throw new Error(
      "Review ID is required."
    );
  }

  try {
    const response =
      await api.patch(
        `/reviews/${encodeURIComponent(
          id
        )}`,
        reviewData
      );

    if (
      !response.data
        ?.success
    ) {
      throw new Error(
        response.data
          ?.message ||
          "Review could not be updated."
      );
    }

    return response.data;
  } catch (error) {
    throw new Error(
      getErrorMessage(
        error,
        "Review could not be updated."
      )
    );
  }
}

/*
 * =====================================================
 * DELETE
 * =====================================================
 */

export async function deleteProductReview(
  reviewId
) {
  const id =
    normalizeId(
      reviewId
    );

  if (!id) {
    throw new Error(
      "Review ID is required."
    );
  }

  try {
    const response =
      await api.delete(
        `/reviews/${encodeURIComponent(
          id
        )}`
      );

    if (
      !response.data
        ?.success
    ) {
      throw new Error(
        response.data
          ?.message ||
          "Review could not be deleted."
      );
    }

    return response.data;
  } catch (error) {
    throw new Error(
      getErrorMessage(
        error,
        "Review could not be deleted."
      )
    );
  }
}