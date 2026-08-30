import mongoose from "mongoose";

import Order from "../models/Order.js";
import ProductVariant from "../models/ProductVariant.js";

import {
  PAYMENT_STATUSES,
  PAISE_PER_RUPEE,
  RAZORPAY_CURRENCY,
} from "../constants/paymentConstants.js";

let cleanupRunning =
  false;

function normalizeText(value) {
  return String(
    value || ""
  ).trim();
}

function getCleanupBatchSize() {
  const configured =
    Number.parseInt(
      process.env
        .PENDING_PAYMENT_CLEANUP_BATCH_SIZE,
      10
    );

  return Number.isInteger(
    configured
  ) && configured > 0
    ? Math.min(
        configured,
        100
      )
    : 20;
}

function getAuthorisedGraceMinutes() {
  const configured =
    Number.parseInt(
      process.env
        .RAZORPAY_AUTHORISED_GRACE_MINUTES,
      10
    );

  return Number.isInteger(
    configured
  ) && configured >= 5
    ? configured
    : 15;
}

function getRazorpayAuthorizationHeader() {
  const keyId =
    normalizeText(
      process.env
        .RAZORPAY_KEY_ID
    );

  const keySecret =
    normalizeText(
      process.env
        .RAZORPAY_KEY_SECRET
    );

  if (
    !keyId ||
    !keySecret
  ) {
    throw new Error(
      "Razorpay API credentials are missing."
    );
  }

  return `Basic ${Buffer.from(
    `${keyId}:${keySecret}`
  ).toString("base64")}`;
}

async function fetchPaymentsForGatewayOrder(
  gatewayOrderId
) {
  const response =
    await fetch(
      `https://api.razorpay.com/v1/orders/${encodeURIComponent(
        gatewayOrderId
      )}/payments`,
      {
        method: "GET",

        headers: {
          Authorization:
            getRazorpayAuthorizationHeader(),

          Accept:
            "application/json",
        },
      }
    );

  const payload =
    await response
      .json()
      .catch(() => ({}));

  if (!response.ok) {
    throw new Error(
      payload?.error
        ?.description ||
        payload?.error
          ?.reason ||
        `Razorpay payment lookup failed with status ${response.status}.`
    );
  }

  return Array.isArray(
    payload?.items
  )
    ? payload.items
    : [];
}

function expectedAmountInPaise(
  order
) {
  return Math.round(
    Number(
      order?.totals
        ?.grandTotal ||
        0
    ) *
      PAISE_PER_RUPEE
  );
}

function validateCapturedPayment({
  order,
  payment,
}) {
  if (
    normalizeText(
      payment?.order_id
    ) !==
    normalizeText(
      order.payment
        ?.razorpayOrderId
    )
  ) {
    throw new Error(
      "Captured payment belongs to a different Razorpay order."
    );
  }

  if (
    Number(
      payment?.amount
    ) !==
    expectedAmountInPaise(
      order
    )
  ) {
    throw new Error(
      "Captured payment amount does not match the local order."
    );
  }

  if (
    normalizeText(
      payment?.currency
    ).toUpperCase() !==
    RAZORPAY_CURRENCY
  ) {
    throw new Error(
      "Captured payment currency does not match the local order."
    );
  }
}

async function markOrderPaidFromReconciliation({
  order,
  payment,
}) {
  validateCapturedPayment({
    order,
    payment,
  });

  const paymentId =
    normalizeText(
      payment.id
    );

  const now =
    new Date();

  const paidAt =
    payment?.created_at
      ? new Date(
          Number(
            payment.created_at
          ) * 1000
        )
      : now;

  const updatedOrder =
    await Order.findOneAndUpdate(
      {
        _id:
          order._id,

        "payment.status": {
          $in: [
            PAYMENT_STATUSES.PENDING,
            PAYMENT_STATUSES.FAILED,
          ],
        },

        "payment.stockRestoredAt":
          null,
      },
      {
        $set: {
          "payment.status":
            PAYMENT_STATUSES.PAID,

          "payment.gatewayStatus":
            "captured",

          "payment.razorpayPaymentId":
            paymentId,

          "payment.transactionId":
            paymentId,

          "payment.paidAt":
            paidAt,

          "payment.verifiedAt":
            now,

          "payment.expiresAt":
            null,

          "payment.lastReconciledAt":
            now,

          "payment.failureCode":
            "",

          "payment.failureDescription":
            "",

          "payment.requiresReview":
            false,

          "payment.reviewReason":
            "",
        },

        $push: {
          paymentHistory: {
            status:
              PAYMENT_STATUSES.PAID,

            note:
              "Captured Razorpay payment found during payment reconciliation.",

            transactionId:
              paymentId,

            changedBy:
              null,

            changedAt:
              now,
          },
        },
      },
      {
        new: true,
      }
    );

  return Boolean(
    updatedOrder
  );
}

async function postponeAuthorisedOrder(
  orderId
) {
  const now =
    new Date();

  const nextCheck =
    new Date(
      now.getTime() +
        getAuthorisedGraceMinutes() *
          60 *
          1000
    );

  await Order.updateOne(
    {
      _id:
        orderId,

      "payment.status": {
        $in: [
          PAYMENT_STATUSES.PENDING,
          PAYMENT_STATUSES.FAILED,
        ],
      },

      "payment.stockRestoredAt":
        null,
    },
    {
      $set: {
        "payment.gatewayStatus":
          "authorized",

        "payment.expiresAt":
          nextCheck,

        "payment.lastReconciledAt":
          now,
      },
    }
  );
}

async function restoreStockExactlyOnce(
  orderId
) {
  const session =
    await mongoose.startSession();

  let restored =
    false;

  try {
    await session.withTransaction(
      async () => {
        const order =
          await Order.findOne({
            _id:
              orderId,

            "payment.method":
              "razorpay",

            "payment.status": {
              $in: [
                PAYMENT_STATUSES.PENDING,
                PAYMENT_STATUSES.FAILED,
              ],
            },

            "payment.stockRestoredAt":
              null,

            orderStatus: {
              $nin: [
                "cancelled",
                "delivered",
              ],
            },
          }).session(
            session
          );

        if (!order) {
          return;
        }

        for (
          const item of
          order.orderItems
        ) {
          const quantity =
            Number(
              item.quantity
            );

          if (
            !Number.isInteger(
              quantity
            ) ||
            quantity < 1
          ) {
            throw new Error(
              `Invalid quantity on order item ${item._id}.`
            );
          }

          const result =
            await ProductVariant.updateOne(
              {
                _id:
                  item.variant,
              },
              {
                $inc: {
                  stock:
                    quantity,
                },
              },
              {
                session,
              }
            );

          if (
            result.matchedCount !==
            1
          ) {
            throw new Error(
              `Variant ${item.variant} could not be found during stock restoration.`
            );
          }
        }

        const now =
          new Date();

        order.payment.status =
          PAYMENT_STATUSES.EXPIRED;

        order.payment.gatewayStatus =
          "expired";

        order.payment.expiredAt =
          now;

        order.payment.expiresAt =
          null;

        order.payment.stockRestoredAt =
          now;

        order.payment.stockRestoreReason =
          "Online payment was not completed before the reservation expired.";

        order.payment.lastReconciledAt =
          now;

        order.orderStatus =
          "cancelled";

        order.cancelledAt =
          now;

        order.cancellation.reason =
          "Online payment reservation expired.";

        order.cancellation.cancelledAt =
          now;

        order.cancellation.cancelledBy =
          null;

        /*
         * Prevent the regular cancellation
         * system from restoring stock again.
         */
        order.cancellation.stockRestored =
          true;

        order.paymentHistory.push({
          status:
            PAYMENT_STATUSES.EXPIRED,

          note:
            "Online payment expired and product stock was restored.",

          transactionId:
            order.payment
              ?.razorpayPaymentId ||
            "",

          changedBy:
            null,

          changedAt:
            now,
        });

        order.statusHistory.push({
          status:
            "cancelled",

          note:
            "Order cancelled automatically because online payment expired.",

          changedBy:
            null,

          changedAt:
            now,
        });

        await order.save({
          session,
        });

        restored =
          true;
      }
    );

    return restored;
  } finally {
    await session.endSession();
  }
}

async function reconcileExpiredOrder(
  order
) {
  const gatewayOrderId =
    normalizeText(
      order.payment
        ?.razorpayOrderId
    );

  /*
   * No Razorpay gateway order was created.
   * It is safe to restore after expiry.
   */
  if (!gatewayOrderId) {
    const restored =
      await restoreStockExactlyOnce(
        order._id
      );

    return restored
      ? "stock_restored"
      : "skipped";
  }

  let payments;

  try {
    payments =
      await fetchPaymentsForGatewayOrder(
        gatewayOrderId
      );
  } catch (error) {
    console.error(
      "Razorpay reconciliation lookup failed:",
      {
        orderNumber:
          order.orderNumber,

        gatewayOrderId,

        message:
          error.message,
      }
    );

    /*
     * Never restore stock when the gateway
     * status cannot be checked.
     */
    return "gateway_check_failed";
  }

  const capturedPayment =
    payments.find(
      (payment) =>
        normalizeText(
          payment?.status
        ) ===
        "captured"
    );

  if (capturedPayment) {
    const markedPaid =
      await markOrderPaidFromReconciliation({
        order,
        payment:
          capturedPayment,
      });

    return markedPaid
      ? "marked_paid"
      : "already_updated";
  }

  const authorisedPayment =
    payments.find(
      (payment) =>
        normalizeText(
          payment?.status
        ) ===
        "authorized"
    );

  if (authorisedPayment) {
    await postponeAuthorisedOrder(
      order._id
    );

    return "authorised_postponed";
  }

  const restored =
    await restoreStockExactlyOnce(
      order._id
    );

  return restored
    ? "stock_restored"
    : "skipped";
}

export async function cleanupExpiredRazorpayOrders() {
  if (cleanupRunning) {
    return {
      skipped: true,
      reason:
        "cleanup_already_running",
    };
  }

  cleanupRunning =
    true;

  try {
    const now =
      new Date();

    const orders =
      await Order.find({
        "payment.method":
          "razorpay",

        "payment.status": {
          $in: [
            PAYMENT_STATUSES.PENDING,
            PAYMENT_STATUSES.FAILED,
          ],
        },

        "payment.expiresAt": {
          $ne: null,
          $lte: now,
        },

        "payment.stockRestoredAt":
          null,

        orderStatus: {
          $nin: [
            "cancelled",
            "delivered",
          ],
        },
      })
        .sort({
          "payment.expiresAt":
            1,
        })
        .limit(
          getCleanupBatchSize()
        )
        .lean();

    const summary = {
      checked:
        orders.length,

      markedPaid:
        0,

      authorisedPostponed:
        0,

      stockRestored:
        0,

      gatewayCheckFailed:
        0,

      skipped:
        0,
    };

    for (
      const order of
      orders
    ) {
      try {
        const result =
          await reconcileExpiredOrder(
            order
          );

        if (
          result ===
          "marked_paid"
        ) {
          summary.markedPaid +=
            1;
        } else if (
          result ===
          "authorised_postponed"
        ) {
          summary.authorisedPostponed +=
            1;
        } else if (
          result ===
          "stock_restored"
        ) {
          summary.stockRestored +=
            1;
        } else if (
          result ===
          "gateway_check_failed"
        ) {
          summary.gatewayCheckFailed +=
            1;
        } else {
          summary.skipped +=
            1;
        }
      } catch (error) {
        summary.skipped +=
          1;

        console.error(
          "Expired order cleanup failed:",
          {
            orderNumber:
              order.orderNumber,

            message:
              error.message,
          }
        );
      }
    }

    if (
      summary.checked > 0
    ) {
      console.log(
        "Expired Razorpay cleanup:",
        summary
      );
    }

    return summary;
  } finally {
    cleanupRunning =
      false;
  }
}

export function startPendingPaymentCleanupScheduler() {
  const configuredInterval =
    Number.parseInt(
      process.env
        .PENDING_PAYMENT_CLEANUP_INTERVAL_MS,
      10
    );

  const interval =
    Number.isInteger(
      configuredInterval
    ) &&
    configuredInterval >=
      10000
      ? configuredInterval
      : 60000;

  const initialTimer =
    setTimeout(() => {
      cleanupExpiredRazorpayOrders()
        .catch((error) => {
          console.error(
            "Initial Razorpay cleanup failed:",
            error
          );
        });
    }, 10000);

  const intervalTimer =
    setInterval(() => {
      cleanupExpiredRazorpayOrders()
        .catch((error) => {
          console.error(
            "Scheduled Razorpay cleanup failed:",
            error
          );
        });
    }, interval);

  initialTimer.unref?.();
  intervalTimer.unref?.();

  console.log(
    `Pending Razorpay cleanup scheduled every ${interval}ms.`
  );

  return () => {
    clearTimeout(
      initialTimer
    );

    clearInterval(
      intervalTimer
    );
  };
}