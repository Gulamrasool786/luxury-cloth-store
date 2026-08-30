const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL ||
  "http://localhost:5000/api";

function getCustomerToken() {
  const rawAuth =
    localStorage.getItem(
      "elegance-auth"
    );

  if (!rawAuth) {
    throw new Error(
      "Please sign in to view your invoice."
    );
  }

  let auth;

  try {
    auth =
      JSON.parse(rawAuth);
  } catch {
    throw new Error(
      "Stored authentication information is invalid."
    );
  }

  const token =
    auth?.state?.token;

  if (!token) {
    throw new Error(
      "Your login session could not be found. Please sign in again."
    );
  }

  return token;
}

async function parseResponse(
  response
) {
  const text =
    await response.text();

  if (!text) {
    return {};
  }

  try {
    return JSON.parse(text);
  } catch {
    return {
      success: false,
      message: text,
    };
  }
}

export async function getMyInvoice(
  orderNumber
) {
  if (!orderNumber) {
    throw new Error(
      "Order number is required."
    );
  }

  const token =
    getCustomerToken();

  const response =
    await fetch(
      `${API_BASE_URL}/orders/my-orders/${encodeURIComponent(
        orderNumber
      )}/invoice`,
      {
        method: "GET",

        headers: {
          Authorization:
            `Bearer ${token}`,
        },
      }
    );

  const result =
    await parseResponse(
      response
    );

  if (!response.ok) {
    if (
      response.status ===
      401
    ) {
      throw new Error(
        "Your login session has expired. Please sign in again."
      );
    }

    if (
      response.status ===
      403
    ) {
      throw new Error(
        "You are not allowed to access this invoice."
      );
    }

    if (
      response.status ===
      404
    ) {
      throw new Error(
        result?.message ||
        "The invoice has not been issued yet."
      );
    }

    throw new Error(
      result?.message ||
      "Invoice could not be loaded."
    );
  }

  return result;
}