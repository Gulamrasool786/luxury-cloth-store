import api from "./api.js";

/*
 * =====================================================
 * HELPERS
 * =====================================================
 */

function normalizeText(value) {
  return String(
    value || ""
  ).trim();
}

function getErrorMessage(
  error,
  fallback
) {
  return (
    error?.response
      ?.data?.message ||
    error?.message ||
    fallback
  );
}

/*
 * =====================================================
 * GET ADMIN REVIEWS
 * =====================================================
 */

export async function getAdminReviews({
  page = 1,
  limit = 12,
  status = "all",
  rating = "all",
  verified = "all",
  search = "",
  sort = "newest",
} = {}) {
  try {
    const response =
      await api.get(
        "/admin/reviews",
        {
          params: {
            page,
            limit,
            status,
            rating,
            verified,
            search:
              normalizeText(
                search
              ),
            sort,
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
          "Admin reviews could not be loaded."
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
        "Admin reviews could not be loaded."
      )
    );
  }
}

/*
 * =====================================================
 * UPDATE MODERATION STATUS
 * =====================================================
 */

export async function updateAdminReviewStatus(
  reviewId,
  status
) {
  const id =
    normalizeText(
      reviewId
    );

  const nextStatus =
    normalizeText(
      status
    ).toLowerCase();

  if (!id) {
    throw new Error(
      "Review ID is required."
    );
  }

  if (
    ![
      "published",
      "hidden",
    ].includes(
      nextStatus
    )
  ) {
    throw new Error(
      "Invalid review status."
    );
  }

  try {
    const response =
      await api.patch(
        `/admin/reviews/${encodeURIComponent(
          id
        )}/status`,
        {
          status:
            nextStatus,
        }
      );

    if (
      !response.data
        ?.success
    ) {
      throw new Error(
        response.data
          ?.message ||
          "Review status could not be updated."
      );
    }

    return {
      message:
        response.data
          ?.message ||
        "Review updated.",

      data:
        response.data
          ?.data || {},
    };
  } catch (error) {
    throw new Error(
      getErrorMessage(
        error,
        "Review status could not be updated."
      )
    );
  }
}