import crypto from "crypto";

export function createPaymentSignature({
  razorpayOrderId,
  razorpayPaymentId,
  secret,
}) {
  if (
    !razorpayOrderId ||
    !razorpayPaymentId ||
    !secret
  ) {
    throw new Error(
      "Payment signature information is incomplete."
    );
  }

  return crypto
    .createHmac(
      "sha256",
      secret
    )
    .update(
      `${razorpayOrderId}|${razorpayPaymentId}`
    )
    .digest("hex");
}

export function verifyPaymentSignature({
  razorpayOrderId,
  razorpayPaymentId,
  razorpaySignature,
}) {
  if (
    !razorpaySignature
  ) {
    return false;
  }

  const expectedSignature =
    createPaymentSignature({
      razorpayOrderId,
      razorpayPaymentId,

      secret:
        process.env
          .RAZORPAY_KEY_SECRET,
    });

  const expectedBuffer =
    Buffer.from(
      expectedSignature,
      "utf8"
    );

  const receivedBuffer =
    Buffer.from(
      razorpaySignature,
      "utf8"
    );

  if (
    expectedBuffer.length !==
    receivedBuffer.length
  ) {
    return false;
  }

  return crypto.timingSafeEqual(
    expectedBuffer,
    receivedBuffer
  );
}