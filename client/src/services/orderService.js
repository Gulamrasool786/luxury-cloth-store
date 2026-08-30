import api from "./api.js";

function getErrorMessage(
  error,
  fallback
) {
  return (
    error.response?.data
      ?.message ||
    error.message ||
    fallback
  );
}

/*
 * -------------------------------------------------------
 * PLACE ORDER
 * -------------------------------------------------------
 */

export async function placeOrder(
  orderData
) {
  try {
    const response =
      await api.post(
        "/orders",
        orderData
      );

    if (
      !response.data?.success
    ) {
      throw new Error(
        response.data?.message ||
          "The order could not be placed."
      );
    }

    return response.data.data;
  } catch (error) {
    throw new Error(
      getErrorMessage(
        error,
        "The order could not be placed."
      )
    );
  }
}

/*
 * -------------------------------------------------------
 * TRACK GUEST ORDER
 * -------------------------------------------------------
 */

export async function trackOrder({
  orderNumber,
  trackingToken,
}) {
  try {
    const response =
      await api.get(
        `/orders/track/${encodeURIComponent(
          orderNumber
        )}`,
        {
          params: {
            token:
              trackingToken,
          },
        }
      );

    if (
      !response.data?.success
    ) {
      throw new Error(
        response.data?.message ||
          "Order information could not be loaded."
      );
    }

    return response.data.data;
  } catch (error) {
    throw new Error(
      getErrorMessage(
        error,
        "Order information could not be loaded."
      )
    );
  }
}

/*
 * -------------------------------------------------------
 * GET LOGGED-IN CUSTOMER ORDERS
 * -------------------------------------------------------
 */

export async function getMyOrders({
  page = 1,
  limit = 8,
} = {}) {
  try {
    const response =
      await api.get(
        "/orders/my-orders",
        {
          params: {
            page,
            limit,
          },
        }
      );

    if (
      !response.data?.success
    ) {
      throw new Error(
        response.data?.message ||
          "Your orders could not be loaded."
      );
    }

    return response.data.data;
  } catch (error) {
    throw new Error(
      getErrorMessage(
        error,
        "Your orders could not be loaded."
      )
    );
  }
}

/*
 * -------------------------------------------------------
 * GET ONE LOGGED-IN CUSTOMER ORDER
 * -------------------------------------------------------
 */

export async function getMyOrderByNumber(
  orderNumber
) {
  const normalizedOrderNumber =
    String(
      orderNumber || ""
    ).trim();

  if (
    !normalizedOrderNumber
  ) {
    throw new Error(
      "Order number is required."
    );
  }

  try {
    const response =
      await api.get(
        `/orders/my-orders/${encodeURIComponent(
          normalizedOrderNumber
        )}`
      );

    if (
      !response.data?.success
    ) {
      throw new Error(
        response.data?.message ||
          "Order details could not be loaded."
      );
    }

    return response.data.data
      .order;
  } catch (error) {
    throw new Error(
      error.response?.data
        ?.message ||
        error.message ||
        "Order details could not be loaded."
    );
  }
}

/*
 * -------------------------------------------------------
 * CANCEL LOGGED-IN CUSTOMER ORDER
 * -------------------------------------------------------
 */

export async function cancelMyOrder({
  orderNumber,
  reason,
}) {
  const normalizedOrderNumber =
    String(
      orderNumber || ""
    ).trim();

  const normalizedReason =
    String(
      reason || ""
    ).trim();

  if (
    !normalizedOrderNumber
  ) {
    throw new Error(
      "Order number is required."
    );
  }

  if (
    normalizedReason.length <
    5
  ) {
    throw new Error(
      "Please provide a clear cancellation reason of at least 5 characters."
    );
  }

  if (
    normalizedReason.length >
    500
  ) {
    throw new Error(
      "Cancellation reason cannot exceed 500 characters."
    );
  }

  try {
    const response =
      await api.patch(
        `/orders/my-orders/${encodeURIComponent(
          normalizedOrderNumber
        )}/cancel`,
        {
          reason:
            normalizedReason,
        }
      );

    if (
      !response.data?.success
    ) {
      throw new Error(
        response.data?.message ||
          "The order could not be cancelled."
      );
    }

    return response.data;
  } catch (error) {
    const serviceError =
      new Error(
        getErrorMessage(
          error,
          "The order could not be cancelled."
        )
      );

    /*
     * Keep HTTP status available to the UI.
     *
     * Example:
     * 409 = order is no longer eligible,
     *       or paid Razorpay cancellation
     *       requires refund handling.
     */
    serviceError.status =
      error.response?.status ||
      error.status ||
      null;

    throw serviceError;
  }
}