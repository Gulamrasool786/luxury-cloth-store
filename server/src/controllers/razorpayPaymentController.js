import crypto from "crypto";

import razorpay from "../config/razorpay.js";
import Order from "../models/Order.js";

import {
  PAYMENT_STATUSES,
  PAISE_PER_RUPEE,
  RAZORPAY_CURRENCY,
} from "../constants/paymentConstants.js";

import {
  verifyPaymentSignature,
} from "../utils/razorpaySignature.js";

function createHttpError(message, statusCode = 400) {
  const error = new Error(message);
  error.statusCode = statusCode;

  return error;
}

function normalizeText(value) {
  return String(value || "").trim();
}

function safeTokenEqual(firstValue, secondValue) {
  const first = Buffer.from(
    normalizeText(firstValue),
    "utf8"
  );

  const second = Buffer.from(
    normalizeText(secondValue),
    "utf8"
  );

  if (
    first.length === 0 ||
    first.length !== second.length
  ) {
    return false;
  }

  return crypto.timingSafeEqual(
    first,
    second
  );
}

function customerOwnsOrder(order, request) {
  const customerId = normalizeText(
    order?.customer?.user?._id ||
      order?.customer?.user
  );

  const requestUserId = normalizeText(
    request.user?._id
  );

  return Boolean(
    customerId &&
      requestUserId &&
      customerId === requestUserId
  );
}

function assertOrderAccess({
  order,
  request,
  trackingToken,
}) {
  if (
    customerOwnsOrder(
      order,
      request
    )
  ) {
    return;
  }

  if (
    safeTokenEqual(
      order?.trackingToken,
      trackingToken
    )
  ) {
    return;
  }

  throw createHttpError(
    "You are not authorised to access this order.",
    403
  );
}

function getExpectedAmount(order) {
  const grandTotal = Number(
    order?.totals?.grandTotal
  );

  if (
    !Number.isFinite(
      grandTotal
    ) ||
    grandTotal <= 0
  ) {
    throw createHttpError(
      "The order has an invalid payment amount.",
      400
    );
  }

  return Math.round(
    grandTotal *
      PAISE_PER_RUPEE
  );
}

async function loadPaymentOrder(orderNumber) {
  const order = await Order.findOne({
    orderNumber,
  }).select(
    "+trackingToken +payment.razorpaySignature"
  );

  if (!order) {
    throw createHttpError(
      "The order could not be found.",
      404
    );
  }

  return order;
}

function serializePayment(order) {
  return {
    orderNumber:
      order.orderNumber,

    method:
      order.payment?.method,

    status:
      order.payment?.status,

    gatewayStatus:
      order.payment
        ?.gatewayStatus,

    transactionId:
      order.payment
        ?.transactionId,

    razorpayOrderId:
      order.payment
        ?.razorpayOrderId,

    razorpayPaymentId:
      order.payment
        ?.razorpayPaymentId,

    paidAt:
      order.payment?.paidAt,

    verifiedAt:
      order.payment
        ?.verifiedAt,
  };
}

/*
 * POST /api/orders/payments/razorpay/create
 */
export async function createRazorpayPaymentOrder(
  request,
  response
) {
  try {
    const orderNumber =
      normalizeText(
        request.body
          ?.orderNumber
      );

    const trackingToken =
      normalizeText(
        request.body
          ?.trackingToken
      );

    if (!orderNumber) {
      throw createHttpError(
        "Order number is required.",
        400
      );
    }

    const order =
      await loadPaymentOrder(
        orderNumber
      );

    assertOrderAccess({
      order,
      request,
      trackingToken,
    });
    if(
      order.payment
      ?.stockRestoredAt ||
      order.payment
      ?.status ===
      PAYMENT_STATUSES.EXPIRED
    ){
      throw createHttpError(
        "This payment reservation expired and its stock was restored. Please place a new order.",
        409
      );
    }

    if (
      order.payment?.method !==
      "razorpay"
    ) {
      throw createHttpError(
        "This order is not configured for Razorpay payment.",
        400
      );
    }

    if (
      order.payment?.status ===
      PAYMENT_STATUSES.PAID
    ) {
      return response
        .status(200)
        .json({
          success: true,

          message:
            "This order has already been paid.",

          data: {
            alreadyPaid: true,

            keyId:
              process.env
                .RAZORPAY_KEY_ID,

            localOrderNumber:
              order.orderNumber,

            payment:
              serializePayment(
                order
              ),
          },
        });
    }

    const amount =
      getExpectedAmount(
        order
      );

    /*
     * Reuse the existing Razorpay order.
     * This prevents duplicate gateway
     * orders during a payment retry.
     */
    if (
      order.payment
        ?.razorpayOrderId
    ) {
      return response
        .status(200)
        .json({
          success: true,

          message:
            "Existing Razorpay order loaded.",

          data: {
            alreadyPaid: false,

            keyId:
              process.env
                .RAZORPAY_KEY_ID,

            localOrderNumber:
              order.orderNumber,

            razorpayOrder: {
              id:
                order.payment
                  .razorpayOrderId,

              amount,

              currency:
                RAZORPAY_CURRENCY,
            },
          },
        });
    }

    const gatewayOrder =
      await razorpay.orders.create({
        amount,

        currency:
          RAZORPAY_CURRENCY,

        receipt:
          order.orderNumber
            .slice(0, 40),

        notes: {
          localOrderNumber:
            order.orderNumber,
        },
      });

    order.payment.gateway =
      "razorpay";

    order.payment.status =
      PAYMENT_STATUSES.PENDING;

    order.payment.razorpayOrderId =
      gatewayOrder.id;

    order.payment.gatewayStatus =
      gatewayOrder.status ||
      "created";



    await order.save();

    return response
      .status(201)
      .json({
        success: true,

        message:
          "Razorpay payment order created.",

        data: {
          alreadyPaid: false,

          keyId:
            process.env
              .RAZORPAY_KEY_ID,

          localOrderNumber:
            order.orderNumber,

          razorpayOrder: {
            id:
              gatewayOrder.id,

            amount:
              gatewayOrder.amount,

            currency:
              gatewayOrder.currency,

            receipt:
              gatewayOrder.receipt,

            status:
              gatewayOrder.status,
          },
        },
      });
  } catch (error) {
    console.error(
      "Create Razorpay payment order error:",
      error
    );

    return response
      .status(
        error.statusCode ||
          500
      )
      .json({
        success: false,

        message:
          error.message ||
          "The Razorpay order could not be created.",
      });
  }
}

/*
 * POST /api/orders/payments/razorpay/verify
 */
export async function verifyRazorpayPayment(
  request,
  response
) {
  try {
    const orderNumber =
      normalizeText(
        request.body
          ?.orderNumber
      );

    const trackingToken =
      normalizeText(
        request.body
          ?.trackingToken
      );

    const razorpayPaymentId =
      normalizeText(
        request.body
          ?.razorpayPaymentId ||
          request.body
            ?.razorpay_payment_id
      );

    const razorpayOrderId =
      normalizeText(
        request.body
          ?.razorpayOrderId ||
          request.body
            ?.razorpay_order_id
      );

    const razorpaySignature =
      normalizeText(
        request.body
          ?.razorpaySignature ||
          request.body
            ?.razorpay_signature
      );

    if (
      !orderNumber ||
      !razorpayPaymentId ||
      !razorpayOrderId ||
      !razorpaySignature
    ) {
      throw createHttpError(
        "Complete Razorpay verification details are required.",
        400
      );
    }

    const order =
      await loadPaymentOrder(
        orderNumber
      );

    assertOrderAccess({
      order,
      request,
      trackingToken,
    });
    if(
      order.payment
      ?.stockRestoredAt ||
      order.payment
      ?.status ===
      PAYMENT_STATUSES.EXPIRED
    ){
      throw createHttpError(
        "This payment reservation and its stock was restored. Please place a new order.",
        409
      );
    }

    if (
      order.payment?.method !==
      "razorpay"
    ) {
      throw createHttpError(
        "This order is not configured for Razorpay payment.",
        400
      );
    }

    const storedGatewayOrderId =
      normalizeText(
        order.payment
          ?.razorpayOrderId
      );

    if (
      !storedGatewayOrderId ||
      storedGatewayOrderId !==
        razorpayOrderId
    ) {
      throw createHttpError(
        "The Razorpay order ID does not match the order stored on the server.",
        400
      );
    }

    const signatureIsValid =
      verifyPaymentSignature({
        razorpayOrderId:
          storedGatewayOrderId,

        razorpayPaymentId,
        razorpaySignature,
      });

    if (!signatureIsValid) {
      throw createHttpError(
        "Razorpay signature verification failed.",
        400
      );
    }

    /*
     * Idempotent verification:
     * repeat requests do not create duplicate
     * payment-history entries.
     */
    if (
      order.payment?.status ===
        PAYMENT_STATUSES.PAID &&
      order.payment
        ?.razorpayPaymentId ===
        razorpayPaymentId
    ) {
      return response
        .status(200)
        .json({
          success: true,

          message:
            "Payment was already verified.",

          data: {
            payment:
              serializePayment(
                order
              ),
          },
        });
    }

    const expectedAmount =
      getExpectedAmount(
        order
      );

    let gatewayPayment =
      await razorpay.payments.fetch(
        razorpayPaymentId
      );

    if (
      normalizeText(
        gatewayPayment
          ?.order_id
      ) !==
      storedGatewayOrderId
    ) {
      throw createHttpError(
        "The Razorpay payment does not belong to this order.",
        400
      );
    }

    if (
      Number(
        gatewayPayment?.amount
      ) !== expectedAmount
    ) {
      throw createHttpError(
        "The Razorpay payment amount does not match the order total.",
        400
      );
    }

    if (
      normalizeText(
        gatewayPayment
          ?.currency
      ).toUpperCase() !==
      RAZORPAY_CURRENCY
    ) {
      throw createHttpError(
        "The Razorpay payment currency does not match the order currency.",
        400
      );
    }

    /*
     * Capture only when the payment remains
     * authorised. If Razorpay auto-capture is
     * enabled, its status should already be
     * captured.
     */
    if (
      gatewayPayment?.status ===
      "authorized"
    ) {
      try {
        gatewayPayment =
          await razorpay
            .payments
            .capture(
              razorpayPaymentId,
              expectedAmount,
              RAZORPAY_CURRENCY
            );
      } catch (captureError) {
        /*
         * The capture request can race with
         * automatic capture. Fetch again before
         * treating it as a real failure.
         */
        const refreshedPayment =
          await razorpay
            .payments
            .fetch(
              razorpayPaymentId
            );

        if (
          refreshedPayment
            ?.status !==
          "captured"
        ) {
          throw captureError;
        }

        gatewayPayment =
          refreshedPayment;
      }
    }

    if (
      gatewayPayment?.status !==
      "captured"
    ) {
      throw createHttpError(
        `Payment is not captured yet. Current status: ${
          gatewayPayment
            ?.status ||
          "unknown"
        }.`,
        409
      );
    }

    const now =
      new Date();

    order.payment.status =
      PAYMENT_STATUSES.PAID;

    order.payment.paidAt =
      gatewayPayment
        ?.created_at
        ? new Date(
            Number(
              gatewayPayment
                .created_at
            ) * 1000
          )
        : now;

    order.payment.transactionId =
      razorpayPaymentId;

    order.payment.gateway =
      "razorpay";

    order.payment.razorpayPaymentId =
      razorpayPaymentId;

    order.payment.razorpaySignature =
      razorpaySignature;

    order.payment.gatewayStatus =
      "captured";

    order.payment.failureCode =
      "";

    order.payment.failureDescription =
      "";

    order.payment.verifiedAt =
      now;

    order.payment.expiresAt = 
      null;
      order.payment.expiredAt = 
      null;
    order.payment.requiresReview = 
      false;
    order.payment.reviewReason = 
    "";


    if (
      Array.isArray(
        order.paymentHistory
      )
    ) {
      order.paymentHistory.push({
        status:
          PAYMENT_STATUSES.PAID,

        note:
          "Razorpay payment captured and verified.",

        transactionId:
          razorpayPaymentId,

        changedBy:
          request.user?._id ||
          null,

        changedAt:
          now,
      });
    }

    await order.save();

    return response
      .status(200)
      .json({
        success: true,

        message:
          "Payment verified successfully.",

        data: {
          payment:
            serializePayment(
              order
            ),
        },
      });
  } catch (error) {
    console.error(
      "Verify Razorpay payment error:",
      error
    );

    return response
      .status(
        error.statusCode ||
          500
      )
      .json({
        success: false,

        message:
          error.message ||
          "The Razorpay payment could not be verified.",
      });
  }
}