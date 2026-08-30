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

export async function getAdminOrders({
  page = 1,
  limit = 12,
  status = "all",
  paymentStatus = "all",
  search = "",
  sort = "newest",
  dateFrom = "",
  dateTo = "",
} = {}) {
  try {
    const response =
      await api.get(
        "/admin/orders",
        {
          params: {
            page,
            limit,
            status,
            paymentStatus,
            search,
            sort,
            dateFrom,
            dateTo,
          },
        }
      );

    if (
      !response.data?.success
    ) {
      throw new Error(
        response.data?.message ||
          "Admin orders could not be loaded."
      );
    }

    return response.data.data;
  } catch (error) {
    throw new Error(
      getErrorMessage(
        error,
        "Admin orders could not be loaded."
      )
    );
  }
}

export async function getAdminOrderByNumber(
  orderNumber
) {
  const normalizedOrderNumber =
    String(
      orderNumber || ""
    ).trim();

  if (!normalizedOrderNumber) {
    throw new Error(
      "Order number is required."
    );
  }

  try {
    const response =
      await api.get(
        `/admin/orders/${encodeURIComponent(
          normalizedOrderNumber
        )}`
      );

    if (
      !response.data?.success
    ) {
      throw new Error(
        response.data?.message ||
          "Admin order details could not be loaded."
      );
    }

    return response.data.data
      .order;
  } catch (error) {
    throw new Error(
      getErrorMessage(
        error,
        "Admin order details could not be loaded."
      )
    );
  }
}

export async function updateAdminOrderStatus({
  orderNumber,
  status,
  note = "",
  courierName = "",
  trackingNumber = "",
}) {
  try {
    const response =
      await api.patch(
        `/admin/orders/${encodeURIComponent(
          orderNumber
        )}/status`,
        {
          status,
          note,
          courierName,
          trackingNumber,
        }
      );

    if (
      !response.data?.success
    ) {
      throw new Error(
        response.data?.message ||
          "Order status could not be updated."
      );
    }

    return response.data.data
      .order;
  } catch (error) {
    throw new Error(
      getErrorMessage(
        error,
        "Order status could not be updated."
      )
    );
  }
}