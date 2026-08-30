const API_BASE_URL = String(
  import.meta.env
    .VITE_API_BASE_URL ||
    import.meta.env
      .VITE_API_URL ||
    "http://localhost:5000/api"
).replace(/\/+$/, "");

let razorpayScriptPromise =
  null;

function getStoredToken() {
  try {
    const raw =
      localStorage.getItem(
        "elegance-auth"
      );

    if (!raw) {
      return "";
    }

    const parsed =
      JSON.parse(raw);

    return (
      parsed?.state?.token ||
      parsed?.token ||
      ""
    );
  } catch {
    return "";
  }
}

async function postJson(
  path,
  body
) {
  const token =
    getStoredToken();

  const response =
    await fetch(
      `${API_BASE_URL}${path}`,
      {
        method: "POST",

        headers: {
          "Content-Type":
            "application/json",

          ...(token
            ? {
                Authorization:
                  `Bearer ${token}`,
              }
            : {}),
        },

        body:
          JSON.stringify(
            body
          ),
      }
    );

  const payload =
    await response
      .json()
      .catch(() => ({}));

  if (!response.ok) {
    const error =
      new Error(
        payload.message ||
          "The payment request failed."
      );

    error.status =
      response.status;

    error.response = {
      status:
        response.status,

      data:
        payload,
    };

    throw error;
  }

  return (
    payload.data ||
    payload
  );
}

export function createRazorpayPaymentOrder({
  orderNumber,
  trackingToken,
}) {
  return postJson(
    "/orders/payments/razorpay/create",
    {
      orderNumber,
      trackingToken,
    }
  );
}

export function verifyRazorpayPayment({
  orderNumber,
  trackingToken,
  razorpayPaymentId,
  razorpayOrderId,
  razorpaySignature,
}) {
  return postJson(
    "/orders/payments/razorpay/verify",
    {
      orderNumber,
      trackingToken,
      razorpayPaymentId,
      razorpayOrderId,
      razorpaySignature,
    }
  );
}

export function loadRazorpayCheckout() {
  if (
    typeof window ===
    "undefined"
  ) {
    return Promise.reject(
      new Error(
        "Razorpay Checkout requires a browser."
      )
    );
  }

  if (window.Razorpay) {
    return Promise.resolve(
      window.Razorpay
    );
  }

  if (
    razorpayScriptPromise
  ) {
    return razorpayScriptPromise;
  }

  razorpayScriptPromise =
    new Promise(
      (
        resolve,
        reject
      ) => {
        const existingScript =
          document.querySelector(
            'script[data-razorpay-checkout="true"]'
          );

        if (existingScript) {
          existingScript.addEventListener(
            "load",
            () => {
              if (
                window.Razorpay
              ) {
                resolve(
                  window.Razorpay
                );
              } else {
                reject(
                  new Error(
                    "Razorpay Checkout loaded incorrectly."
                  )
                );
              }
            },
            {
              once: true,
            }
          );

          existingScript.addEventListener(
            "error",
            () => {
              razorpayScriptPromise =
                null;

              reject(
                new Error(
                  "Razorpay Checkout could not be loaded."
                )
              );
            },
            {
              once: true,
            }
          );

          return;
        }

        const script =
          document.createElement(
            "script"
          );

        script.src =
          "https://checkout.razorpay.com/v1/checkout.js";

        script.async =
          true;

        script.dataset
          .razorpayCheckout =
          "true";

        script.onload =
          () => {
            if (
              window.Razorpay
            ) {
              resolve(
                window.Razorpay
              );

              return;
            }

            reject(
              new Error(
                "Razorpay Checkout loaded incorrectly."
              )
            );
          };

        script.onerror =
          () => {
            razorpayScriptPromise =
              null;

            reject(
              new Error(
                "Razorpay Checkout could not be loaded."
              )
            );
          };

        document.head
          .appendChild(
            script
          );
      }
    );

  return razorpayScriptPromise;
}

export async function openRazorpayCheckout({
  key,
  amount,
  currency = "INR",
  orderId,
  businessName,
  description,
  customer = {},
  notes = {},
}) {
  const Razorpay =
    await loadRazorpayCheckout();

  return new Promise(
    (
      resolve,
      reject
    ) => {
      let settled =
        false;

      function resolveOnce(
        value
      ) {
        if (settled) {
          return;
        }

        settled = true;
        resolve(value);
      }

      function rejectOnce(
        error
      ) {
        if (settled) {
          return;
        }

        settled = true;
        reject(error);
      }

      const checkout =
        new Razorpay({
          key,
          amount,
          currency,

          order_id:
            orderId,

          name:
            businessName,

          description,

          prefill: {
            name:
              customer.name ||
              "",

            email:
              customer.email ||
              "",

            contact:
              customer.contact ||
              "",
          },

          notes,

          theme: {
            color:
              "#171717",
          },

          retry: {
            enabled: true,
            max_count: 3,
          },

          handler:
            resolveOnce,

          modal: {
            confirm_close:
              true,

            ondismiss:
              () => {
                rejectOnce(
                  new Error(
                    "Payment was not completed. You can retry using the same order."
                  )
                );
              },
          },
        });

      checkout.on(
        "payment.failed",
        (result) => {
          const description =
            result?.error
              ?.description ||
            result?.error
              ?.reason ||
            "Razorpay payment failed.";

          rejectOnce(
            new Error(
              description
            )
          );
        }
      );

      checkout.open();
    }
  );
}