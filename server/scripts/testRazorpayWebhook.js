import crypto from "crypto";
import "dotenv/config";

const webhookSecret =
  process.env
    .RAZORPAY_WEBHOOK_SECRET;

if (!webhookSecret) {
  throw new Error(
    "RAZORPAY_WEBHOOK_SECRET is missing."
  );
}

const eventId =
  `local-test-${Date.now()}`;

const payload = {
  entity:
    "event",

  event:
    "payment.failed",

  contains: [
    "payment",
  ],

  payload: {
    payment: {
      entity: {
        id:
          "pay_local_test",

        entity:
          "payment",

        amount:
          10000,

        currency:
          "INR",

        status:
          "failed",

        order_id:
          "order_local_test",

        error_code:
          "BAD_REQUEST_ERROR",

        error_description:
          "Local webhook test failure.",

        error_reason:
          "payment_failed",

        created_at:
          Math.floor(
            Date.now() /
              1000
          ),
      },
    },
  },

  created_at:
    Math.floor(
      Date.now() /
        1000
    ),
};

const rawBody =
  JSON.stringify(
    payload
  );

const signature =
  crypto
    .createHmac(
      "sha256",
      webhookSecret
    )
    .update(rawBody)
    .digest("hex");

const response =
  await fetch(
    "http://localhost:5000/api/webhooks/razorpay",
    {
      method:
        "POST",

      headers: {
        "Content-Type":
          "application/json",

        "X-Razorpay-Signature":
          signature,

        "X-Razorpay-Event-Id":
          eventId,
      },

      body:
        rawBody,
    }
  );

const result =
  await response
    .json()
    .catch(() => ({}));

console.log({
  status:
    response.status,
  result,
});