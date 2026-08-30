const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL ||
  import.meta.env.VITE_API_URL ||
  "http://localhost:5000/api"
).replace(/\/+$/, "");

function normalizeText(value) {
  return String(value || "").trim();
}

function getAdminToken() {
  const rawAuth = localStorage.getItem("elegance-auth");

  if (!rawAuth) {
    throw new Error(
      "Authentication information was not found. Please sign in again."
    );
  }

  let auth;

  try {
    auth = JSON.parse(rawAuth);
  } catch {
    localStorage.removeItem("elegance-auth");

    throw new Error(
      "Stored authentication information is invalid. Please sign in again."
    );
  }

  const token = normalizeText(auth?.state?.token);

  if (!token) {
    throw new Error(
      "Authentication token was not found. Please sign in again."
    );
  }

  return token;
}

async function parseResponse(response) {
  const text = await response.text();

  if (!text) {
    return {};
  }

  try {
    return JSON.parse(text);
  } catch {
    return {
      success: response.ok,
      message: text,
    };
  }
}

async function adminRequest(endpoint, options = {}) {
  const token = getAdminToken();

  const headers = new Headers(
    options.headers || {}
  );

  const isFormData =
    typeof FormData !== "undefined" &&
    options.body instanceof FormData;

  headers.set(
    "Authorization",
    `Bearer ${token}`
  );

  if (
    options.body &&
    !isFormData &&
    !headers.has("Content-Type")
  ) {
    headers.set(
      "Content-Type",
      "application/json"
    );
  }

  let response;

  try {
    response = await fetch(
      `${API_BASE_URL}${endpoint}`,
      {
        ...options,
        headers,
      }
    );
  } catch (error) {
    throw new Error(
      error?.message === "Failed to fetch"
        ? "Could not connect to the backend server."
        : error?.message ||
          "The request could not be sent."
    );
  }

  const result =
    await parseResponse(response);

  if (response.status === 401) {
    localStorage.removeItem(
      "elegance-auth"
    );

    const error = new Error(
      result?.message ||
        "Your session has expired. Please sign in again."
    );

    error.status =
      response.status;

    error.data =
      result;

    throw error;
  }

  if (!response.ok) {
    const error = new Error(
      result?.message ||
        `Request failed with status ${response.status}.`
    );

    error.status =
      response.status;

    error.data =
      result;

    throw error;
  }

  return result;
}

function requireOrderNumber(
  orderNumber
) {
  const normalizedOrderNumber =
    normalizeText(orderNumber);

  if (!normalizedOrderNumber) {
    throw new Error(
      "Order number is required."
    );
  }

  return normalizedOrderNumber;
}

export async function updateAdminPaymentStatus(
  orderNumber,
  payload
) {
  const normalizedOrderNumber =
    requireOrderNumber(
      orderNumber
    );

  return adminRequest(
    `/admin/orders/${encodeURIComponent(
      normalizedOrderNumber
    )}/payment`,
    {
      method:
        "PATCH",

      body:
        JSON.stringify(
          payload || {}
        ),
    }
  );
}

export async function issueAdminInvoice(
  orderNumber,
  payload
) {
  const normalizedOrderNumber =
    requireOrderNumber(
      orderNumber
    );

  return adminRequest(
    `/admin/orders/${encodeURIComponent(
      normalizedOrderNumber
    )}/invoice`,
    {
      method:
        "POST",

      body:
        JSON.stringify(
          payload || {}
        ),
    }
  );
}

export async function getAdminInvoice(
  orderNumber
) {
  const normalizedOrderNumber =
    requireOrderNumber(
      orderNumber
    );

  return adminRequest(
    `/admin/orders/${encodeURIComponent(
      normalizedOrderNumber
    )}/invoice`
  );
}

export async function createAdminFullRefund({
  orderNumber,
  reason,
}) {
  const normalizedOrderNumber =
    requireOrderNumber(
      orderNumber
    );

  const normalizedReason =
    normalizeText(reason);

  if (
    normalizedReason.length < 5
  ) {
    throw new Error(
      "Please provide a clear refund reason."
    );
  }

  return adminRequest(
    `/admin/orders/${encodeURIComponent(
      normalizedOrderNumber
    )}/refund`,
    {
      method:
        "POST",

      body:
        JSON.stringify({
          reason:
            normalizedReason,
        }),
    }
  );
}

export async function reconcileAdminRefund({
  orderNumber,
}) {
  const normalizedOrderNumber =
    requireOrderNumber(
      orderNumber
    );

  return adminRequest(
    `/admin/orders/${encodeURIComponent(
      normalizedOrderNumber
    )}/refund/reconcile`,
    {
      method:
        "POST",
    }
  );
}