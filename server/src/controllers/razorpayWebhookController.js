import crypto from "node:crypto";

import Order from "../models/Order.js";

import RazorpayWebhookEvent from "../models/RazorpayWebhookEvent.js";

const PAISE_PER_RUPEE =
  100;

const RAZORPAY_CURRENCY =
  "INR";

const PAYMENT_STATUSES = {
  UNPAID:
    "unpaid",

  PENDING:
    "pending",

  PAID:
    "paid",

  FAILED:
    "failed",

  EXPIRED:
    "expired",

  REFUNDED:
    "refunded",
};

const REFUND_STATUS_PRIORITY = {
  initiating:
    0,

  pending:
    1,

  failed:
    2,

  processed:
    3,
};

const STALE_PROCESSING_MS =
  5 *
  60 *
  1000;

const SUPPORTED_EVENTS =
  new Set([
    "payment.captured",

    "payment.failed",

    "order.paid",

    "refund.created",

    "refund.processed",

    "refund.failed",

    "refund.speed_changed",
  ]);

function normalizeText(
  value
) {
  return String(
    value ??
    ""
  ).trim();
}

function createHttpError(
  message,
  statusCode = 400
) {
  const error =
    new Error(
      message
    );

  error.statusCode =
    statusCode;

  return error;
}

function safeEqual(
  firstValue,
  secondValue
) {
  const first =
    Buffer.from(
      normalizeText(
        firstValue
      ),
      "utf8"
    );

  const second =
    Buffer.from(
      normalizeText(
        secondValue
      ),
      "utf8"
    );

  if (
    first.length ===
      0 ||
    first.length !==
      second.length
  ) {
    return false;
  }

  return crypto
    .timingSafeEqual(
      first,
      second
    );
}

/*
 * Validate Razorpay webhook signature
 * using the ORIGINAL raw request body.
 */
function verifyWebhookSignature({
  rawBody,
  receivedSignature,
}) {
  const webhookSecret =
    normalizeText(
      process.env
        .RAZORPAY_WEBHOOK_SECRET
    );

  if (
    !webhookSecret
  ) {
    throw createHttpError(
      "RAZORPAY_WEBHOOK_SECRET is missing.",
      500
    );
  }

  if (
    !Buffer.isBuffer(
      rawBody
    )
  ) {
    throw createHttpError(
      "Razorpay webhook body must be received as a raw Buffer.",
      500
    );
  }

  const expectedSignature =
    crypto
      .createHmac(
        "sha256",
        webhookSecret
      )
      .update(
        rawBody
      )
      .digest(
        "hex"
      );

  return safeEqual(
    expectedSignature,
    receivedSignature
  );
}

/*
 * Fallback deduplication ID when Razorpay
 * event header is unavailable.
 */
function createFallbackEventId(
  rawBody
) {
  return crypto
    .createHash(
      "sha256"
    )
    .update(
      rawBody
    )
    .digest(
      "hex"
    );
}

function getPaymentEntity(
  payload
) {
  return (
    payload
      ?.payload
      ?.payment
      ?.entity ||
    null
  );
}

function getOrderEntity(
  payload
) {
  return (
    payload
      ?.payload
      ?.order
      ?.entity ||
    null
  );
}

function getRefundEntity(
  payload
) {
  return (
    payload
      ?.payload
      ?.refund
      ?.entity ||
    null
  );
}

function getGatewayOrderId(
  payload
) {
  const payment =
    getPaymentEntity(
      payload
    );

  const gatewayOrder =
    getOrderEntity(
      payload
    );

  return normalizeText(
    payment?.order_id ||
    gatewayOrder?.id
  );
}

function getPaymentId(
  payload
) {
  const refund =
    getRefundEntity(
      payload
    );

  return normalizeText(
    refund?.payment_id ||
    getPaymentEntity(
      payload
    )?.id
  );
}

function getRefundId(
  payload
) {
  return normalizeText(
    getRefundEntity(
      payload
    )?.id
  );
}

function getEntityId(
  payload
) {
  return (
    getRefundId(
      payload
    ) ||
    getPaymentId(
      payload
    ) ||
    getGatewayOrderId(
      payload
    )
  );
}

function getPayloadDate(
  payload
) {
  const createdAt =
    Number(
      payload
        ?.created_at
    );

  if (
    !Number.isFinite(
      createdAt
    ) ||
    createdAt <=
      0
  ) {
    return null;
  }

  return new Date(
    createdAt *
      1000
  );
}

function getGatewayCreatedAt(
  entity
) {
  const createdAt =
    Number(
      entity
        ?.created_at
    );

  if (
    !Number.isFinite(
      createdAt
    ) ||
    createdAt <=
      0
  ) {
    return null;
  }

  return new Date(
    createdAt *
      1000
  );
}

/*
 * Claim a webhook event exactly once.
 *
 * Failed events may be retried.
 * Processing events may be retried after
 * becoming stale for five minutes.
 */
async function claimWebhookEvent({
  eventId,
  eventName,
  entityId,
  payloadCreatedAt,
}) {
  const now =
    new Date();

  try {
    const record =
      await RazorpayWebhookEvent
        .create({
          eventId,

          eventName,

          entityId,

          status:
            "processing",

          attempts:
            1,

          errorMessage:
            "",

          processedAt:
            null,

          payloadCreatedAt,

          lastAttemptAt:
            now,
        });

    return {
      shouldProcess:
        true,

      record,
    };
  } catch (
    error
  ) {
    if (
      error?.code !==
      11000
    ) {
      throw error;
    }

    const existing =
      await RazorpayWebhookEvent
        .findOne({
          eventId,
        });

    if (
      !existing
    ) {
      throw error;
    }

    if (
      existing.status ===
      "processed"
    ) {
      return {
        shouldProcess:
          false,

        record:
          existing,
      };
    }

    const updatedAt =
      existing.updatedAt
        ? new Date(
            existing
              .updatedAt
          ).getTime()
        : 0;

    const processingIsStale =
      existing.status ===
        "processing" &&
      (
        !updatedAt ||
        Date.now() -
          updatedAt >=
          STALE_PROCESSING_MS
      );

    if (
      existing.status ===
        "failed" ||
      processingIsStale
    ) {
      existing.status =
        "processing";

      existing.attempts =
        Number(
          existing
            .attempts ||
          0
        ) + 1;

      existing.errorMessage =
        "";

      existing.processedAt =
        null;

      existing.lastAttemptAt =
        now;

      existing.eventName =
        eventName;

      existing.entityId =
        entityId;

      existing.payloadCreatedAt =
        payloadCreatedAt ||
        existing
          .payloadCreatedAt;

      await existing
        .save();

      return {
        shouldProcess:
          true,

        record:
          existing,
      };
    }

    return {
      shouldProcess:
        false,

      record:
        existing,
    };
  }
}

async function markEventProcessed(
  record
) {
  record.status =
    "processed";

  record.errorMessage =
    "";

  record.processedAt =
    new Date();

  await record
    .save();
}

async function markEventFailed(
  record,
  error
) {
  record.status =
    "failed";

  record.errorMessage =
    normalizeText(
      error?.message
    ).slice(
      0,
      1000
    );

  record.lastAttemptAt =
    new Date();

  await record
    .save();
}

function ensureOrderCollections(
  order
) {
  if (
    !Array.isArray(
      order.paymentHistory
    )
  ) {
    order.paymentHistory =
      [];
  }

  if (
    !Array.isArray(
      order.refunds
    )
  ) {
    order.refunds =
      [];
  }
}

function expectedAmountInPaise(
  order
) {
  const grandTotal =
    Number(
      order
        ?.totals
        ?.grandTotal
    );

  if (
    !Number.isFinite(
      grandTotal
    ) ||
    grandTotal <=
      0
  ) {
    throw createHttpError(
      "The local order has an invalid grand total.",
      400
    );
  }

  return Math.round(
    grandTotal *
      PAISE_PER_RUPEE
  );
}

function paymentHistoryAlreadyExists({
  order,
  status,
  transactionId,
}) {
  const history =
    Array.isArray(
      order.paymentHistory
    )
      ? order
          .paymentHistory
      : [];

  return history.some(
    (
      entry
    ) =>
      normalizeText(
        entry.status
      ) ===
        status &&
      normalizeText(
        entry
          .transactionId
      ) ===
        transactionId
  );
}

function pushPaymentHistory({
  order,
  status,
  note,
  transactionId,
  changedAt,
}) {
  if (
    paymentHistoryAlreadyExists({
      order,
      status,
      transactionId,
    })
  ) {
    return;
  }

  order.paymentHistory
    .push({
      status,

      note:
        normalizeText(
          note
        ).slice(
          0,
          500
        ),

      transactionId:
        normalizeText(
          transactionId
        ),

      changedBy:
        null,

      changedAt:
        changedAt ||
        new Date(),
    });
}

/*
 * PAYMENT WEBHOOKS
 */

function validateCapturedPayment({
  order,
  payment,
}) {
  const expectedAmount =
    expectedAmountInPaise(
      order
    );

  if (
    Number(
      payment?.amount
    ) !==
    expectedAmount
  ) {
    throw createHttpError(
      "Webhook payment amount does not match the local order.",
      400
    );
  }

  if (
    normalizeText(
      payment
        ?.currency
    ).toUpperCase() !==
    RAZORPAY_CURRENCY
  ) {
    throw createHttpError(
      "Webhook payment currency does not match the local order.",
      400
    );
  }

  const localGatewayOrderId =
    normalizeText(
      order
        .payment
        ?.razorpayOrderId
    );

  const incomingGatewayOrderId =
    normalizeText(
      payment
        ?.order_id
    );

  if (
    localGatewayOrderId &&
    incomingGatewayOrderId &&
    localGatewayOrderId !==
      incomingGatewayOrderId
  ) {
    throw createHttpError(
      "Webhook payment does not belong to this local order.",
      400
    );
  }
}

async function processCapturedPayment({
  order,
  payment,
  eventName,
}) {
  ensureOrderCollections(
    order
  );

  validateCapturedPayment({
    order,
    payment,
  });

  const paymentId =
    normalizeText(
      payment?.id
    );

  if (
    !/^pay_[A-Za-z0-9]+$/
      .test(
        paymentId
      )
  ) {
    throw createHttpError(
      "Webhook contains an invalid Razorpay payment ID.",
      400
    );
  }

  /*
   * Important out-of-order protection.
   *
   * Never allow an old payment.captured event
   * to turn a refunded payment back into paid.
   */
  if (
    order.payment
      ?.status ===
    PAYMENT_STATUSES
      .REFUNDED
  ) {
    return;
  }

  const alreadyPaid =
    order.payment
      ?.status ===
      PAYMENT_STATUSES
        .PAID &&
    normalizeText(
      order.payment
        ?.razorpayPaymentId
    ) ===
      paymentId;

  if (
    alreadyPaid
  ) {
    return;
  }

  const now =
    new Date();

  order.payment.method =
    "razorpay";

  order.payment.gateway =
    "razorpay";

  order.payment.status =
    PAYMENT_STATUSES
      .PAID;

  order.payment
    .razorpayPaymentId =
    paymentId;

  order.payment
    .transactionId =
    paymentId;

  order.payment
    .gatewayStatus =
    "captured";

  order.payment
    .failureCode =
    "";

  order.payment
    .failureDescription =
    "";

  order.payment
    .verifiedAt =
    now;

  order.payment
    .expiresAt =
    null;

  order.payment
    .expiredAt =
    null;

  order.payment
    .requiresReview =
    false;

  order.payment
    .reviewReason =
    "";

  order.payment
    .paidAt =
    getGatewayCreatedAt(
      payment
    ) ||
    now;

  pushPaymentHistory({
    order,

    status:
      PAYMENT_STATUSES
        .PAID,

    note:
      `Razorpay payment confirmed through ${eventName} webhook.`,

    transactionId:
      paymentId,

    changedAt:
      now,
  });

  await order
    .save();
}

async function processFailedPayment({
  order,
  payment,
}) {
  ensureOrderCollections(
    order
  );

  /*
   * Never overwrite an already successful
   * or refunded payment with an old failure.
   */
  if (
    order.payment
      ?.status ===
      PAYMENT_STATUSES
        .PAID ||
    order.payment
      ?.status ===
      PAYMENT_STATUSES
        .REFUNDED
  ) {
    return;
  }

  const paymentId =
    normalizeText(
      payment?.id
    );

  if (
    !/^pay_[A-Za-z0-9]+$/
      .test(
        paymentId
      )
  ) {
    throw createHttpError(
      "payment.failed webhook contains an invalid payment ID.",
      400
    );
  }

  const alreadyFailed =
    order.payment
      ?.status ===
      PAYMENT_STATUSES
        .FAILED &&
    normalizeText(
      order.payment
        ?.razorpayPaymentId
    ) ===
      paymentId;

  if (
    alreadyFailed
  ) {
    return;
  }

  const now =
    new Date();

  order.payment.method =
    "razorpay";

  order.payment.gateway =
    "razorpay";

  order.payment.status =
    PAYMENT_STATUSES
      .FAILED;

  order.payment
    .gatewayStatus =
    "failed";

  order.payment
    .razorpayPaymentId =
    paymentId;

  order.payment
    .transactionId =
    paymentId;

  order.payment
    .failureCode =
    normalizeText(
      payment
        ?.error_code
    );

  order.payment
    .failureDescription =
    normalizeText(
      payment
        ?.error_description ||
      payment
        ?.error_reason
    );

  pushPaymentHistory({
    order,

    status:
      PAYMENT_STATUSES
        .FAILED,

    note:
      order.payment
        .failureDescription ||
      "Razorpay payment failed.",

    transactionId:
      paymentId,

    changedAt:
      now,
  });

  await order
    .save();
}

async function processPaymentEvent({
  eventName,
  payload,
}) {
  const gatewayOrderId =
    getGatewayOrderId(
      payload
    );

  if (
    !gatewayOrderId
  ) {
    console.warn(
      "Webhook ignored: gateway order ID is missing.",
      {
        eventName,
      }
    );

    return {
      ignored:
        true,

      reason:
        "gateway_order_id_missing",
    };
  }

  const order =
    await Order
      .findOne({
        "payment.razorpayOrderId":
          gatewayOrderId,
      });

  if (
    !order
  ) {
    console.warn(
      "Webhook local order not found:",
      {
        eventName,

        gatewayOrderId,
      }
    );

    return {
      ignored:
        true,

      reason:
        "local_order_not_found",
    };
  }

  const payment =
    getPaymentEntity(
      payload
    );

  if (
    eventName ===
      "payment.captured" ||
    eventName ===
      "order.paid"
  ) {
    if (
      !payment
    ) {
      throw createHttpError(
        `${eventName} webhook does not contain a payment entity.`,
        400
      );
    }

    await processCapturedPayment({
      order,

      payment,

      eventName,
    });

    return {
      ignored:
        false,

      orderNumber:
        order
          .orderNumber,

      paymentStatus:
        order.payment
          ?.status,
    };
  }

  if (
    eventName ===
    "payment.failed"
  ) {
    if (
      !payment
    ) {
      throw createHttpError(
        "payment.failed webhook does not contain a payment entity.",
        400
      );
    }

    await processFailedPayment({
      order,

      payment,
    });

    return {
      ignored:
        false,

      orderNumber:
        order
          .orderNumber,

      paymentStatus:
        order.payment
          ?.status,
    };
  }

  return {
    ignored:
      true,

    reason:
      "unsupported_payment_event",
  };
}

/*
 * REFUND WEBHOOKS
 */

function getRefundReason(
  refund,
  eventName
) {
  const notes =
    refund?.notes;

  if (
    notes &&
    typeof notes ===
      "object" &&
    !Array.isArray(
      notes
    )
  ) {
    const reason =
      normalizeText(
        notes.reason ||
        notes.comment
      );

    if (
      reason
    ) {
      return reason
        .slice(
          0,
          500
        );
    }
  }

  return (
    `Razorpay refund synchronized from ${eventName} webhook.`
  ).slice(
    0,
    500
  );
}

function validateRefundEntity({
  order,
  refund,
  payment,
}) {
  const refundId =
    normalizeText(
      refund?.id
    );

  const paymentId =
    normalizeText(
      refund
        ?.payment_id ||
      payment?.id
    );

  const amountPaise =
    Number(
      refund
        ?.amount
    );

  const expectedAmount =
    expectedAmountInPaise(
      order
    );

  if (
    !/^rfnd_[A-Za-z0-9]+$/
      .test(
        refundId
      )
  ) {
    throw createHttpError(
      "Refund webhook contains an invalid refund ID.",
      400
    );
  }

  if (
    !/^pay_[A-Za-z0-9]+$/
      .test(
        paymentId
      )
  ) {
    throw createHttpError(
      "Refund webhook contains an invalid payment ID.",
      400
    );
  }

  const localPaymentId =
    normalizeText(
      order.payment
        ?.razorpayPaymentId ||
      order.payment
        ?.transactionId
    );

  if (
    localPaymentId &&
    localPaymentId !==
      paymentId
  ) {
    throw createHttpError(
      "Refund webhook payment does not belong to this local order.",
      409
    );
  }

  if (
    normalizeText(
      refund
        ?.currency
    ).toUpperCase() !==
    RAZORPAY_CURRENCY
  ) {
    throw createHttpError(
      "Refund webhook currency does not match the order.",
      409
    );
  }

  if (
    !Number.isFinite(
      amountPaise
    ) ||
    amountPaise <=
      0 ||
    amountPaise >
      expectedAmount
  ) {
    throw createHttpError(
      "Refund webhook amount is invalid for this order.",
      409
    );
  }

  const localGatewayOrderId =
    normalizeText(
      order.payment
        ?.razorpayOrderId
    );

  const incomingGatewayOrderId =
    normalizeText(
      payment?.order_id
    );

  if (
    localGatewayOrderId &&
    incomingGatewayOrderId &&
    localGatewayOrderId !==
      incomingGatewayOrderId
  ) {
    throw createHttpError(
      "Refund webhook gateway order does not match this local order.",
      409
    );
  }

  return {
    refundId,

    paymentId,

    amountPaise,

    expectedAmount,
  };
}

async function findOrderForRefundEvent({
  refund,
  payment,
}) {
  const refundId =
    normalizeText(
      refund?.id
    );

  const paymentId =
    normalizeText(
      refund
        ?.payment_id ||
      payment?.id
    );

  const gatewayOrderId =
    normalizeText(
      payment
        ?.order_id
    );

  const noteOrderNumber =
    (
      refund?.notes &&
      typeof refund
        .notes ===
        "object" &&
      !Array.isArray(
        refund.notes
      )
    )
      ? normalizeText(
          refund
            .notes
            .orderNumber
        )
      : "";

  if (
    refundId
  ) {
    const byRefundId =
      await Order
        .findOne({
          "refunds.refundId":
            refundId,
        });

    if (
      byRefundId
    ) {
      return byRefundId;
    }
  }

  if (
    paymentId
  ) {
    const byPaymentId =
      await Order
        .findOne({
          $or: [
            {
              "payment.razorpayPaymentId":
                paymentId,
            },

            {
              "payment.transactionId":
                paymentId,
            },
          ],
        });

    if (
      byPaymentId
    ) {
      return byPaymentId;
    }
  }

  if (
    gatewayOrderId
  ) {
    const byGatewayOrder =
      await Order
        .findOne({
          "payment.razorpayOrderId":
            gatewayOrderId,
        });

    if (
      byGatewayOrder
    ) {
      return byGatewayOrder;
    }
  }

  if (
    noteOrderNumber
  ) {
    return Order
      .findOne({
        orderNumber:
          noteOrderNumber,
      });
  }

  return null;
}

function findOrCreateRefundRecord({
  order,
  refund,
  eventName,
  paymentId,
  refundId,
  amountPaise,
  expectedAmount,
}) {
  ensureOrderCollections(
    order
  );

  let refundRecord =
    order.refunds
      .find(
        (
          record
        ) =>
          normalizeText(
            record
              ?.refundId
          ) ===
          refundId
      );

  if (
    refundRecord
  ) {
    return refundRecord;
  }

  /*
   * refund.created may arrive before the
   * admin HTTP request has completed saving
   * Razorpay's refund ID.
   */
  refundRecord =
    order.refunds
      .find(
        (
          record
        ) =>
          normalizeText(
            record
              ?.paymentId
          ) ===
            paymentId &&
          [
            "initiating",
            "pending",
          ].includes(
            normalizeText(
              record
                ?.status
            ).toLowerCase()
          ) &&
          !normalizeText(
            record
              ?.refundId
          )
      );

  if (
    refundRecord
  ) {
    refundRecord
      .refundId =
      refundId;

    return refundRecord;
  }

  const amountRupees =
    amountPaise /
    PAISE_PER_RUPEE;

  order.refunds
    .push({
      type:
        amountPaise >=
        expectedAmount
          ? "full"
          : "partial",

      idempotencyKey:
        "",

      refundId,

      paymentId,

      amount:
        amountRupees,

      amountPaise,

      currency:
        normalizeText(
          refund
            ?.currency
        ).toUpperCase() ||
        RAZORPAY_CURRENCY,

      status:
        "initiating",

      reason:
        getRefundReason(
          refund,
          eventName
        ),

      receipt:
        normalizeText(
          refund
            ?.receipt
        ),

      speedRequested:
        normalizeText(
          refund
            ?.speed_requested
        ) ||
        "normal",

      speedProcessed:
        normalizeText(
          refund
            ?.speed_processed
        ),

      gatewayCreatedAt:
        getGatewayCreatedAt(
          refund
        ),

      requestedAt:
        getGatewayCreatedAt(
          refund
        ) ||
        new Date(),

      initiatedBy:
        null,
    });

  return order.refunds[
    order.refunds
      .length -
      1
  ];
}

function shouldApplyRefundStatus({
  currentStatus,
  incomingStatus,
}) {
  const currentPriority =
    REFUND_STATUS_PRIORITY[
      currentStatus
    ];

  const incomingPriority =
    REFUND_STATUS_PRIORITY[
      incomingStatus
    ];

  if (
    incomingPriority ===
    undefined
  ) {
    return false;
  }

  if (
    currentPriority ===
    undefined
  ) {
    return true;
  }

  /*
   * Stops out-of-order events from moving
   * processed -> pending.
   */
  return (
    incomingPriority >=
    currentPriority
  );
}

function getProcessedRefundTotalPaise(
  order
) {
  return (
    order.refunds ||
    []
  ).reduce(
    (
      total,
      record
    ) => {
      if (
        normalizeText(
          record
            ?.status
        ).toLowerCase() !==
        "processed"
      ) {
        return total;
      }

      const amountPaise =
        Number(
          record
            ?.amountPaise
        );

      if (
        Number.isFinite(
          amountPaise
        ) &&
        amountPaise >
          0
      ) {
        return (
          total +
          amountPaise
        );
      }

      const amount =
        Number(
          record?.amount
        );

      return (
        total +
        (
          Number.isFinite(
            amount
          )
            ? Math.round(
                amount *
                PAISE_PER_RUPEE
              )
            : 0
        )
      );
    },
    0
  );
}

function applyRefundEntity({
  order,
  refundRecord,
  refund,
  eventDate,
  expectedAmount,
}) {
  const now =
    new Date();

  const effectiveDate =
    eventDate ||
    now;

  const refundId =
    normalizeText(
      refund?.id
    );

  const incomingStatus =
    normalizeText(
      refund
        ?.status
    ).toLowerCase();

  const currentStatus =
    normalizeText(
      refundRecord
        ?.status
    ).toLowerCase();

  refundRecord.refundId =
    refundId;

  refundRecord.paymentId =
    normalizeText(
      refund
        ?.payment_id ||
      refundRecord
        ?.paymentId
    );

  const amountPaise =
    Number(
      refund
        ?.amount
    );

  if (
    Number.isFinite(
      amountPaise
    ) &&
    amountPaise >
      0
  ) {
    refundRecord
      .amountPaise =
      amountPaise;

    refundRecord
      .amount =
      amountPaise /
      PAISE_PER_RUPEE;

    refundRecord
      .type =
      amountPaise >=
      expectedAmount
        ? "full"
        : "partial";
  }

  refundRecord.currency =
    normalizeText(
      refund
        ?.currency
    ).toUpperCase() ||
    RAZORPAY_CURRENCY;

  refundRecord.receipt =
    normalizeText(
      refund?.receipt ||
      refundRecord
        ?.receipt
    );

  refundRecord
    .speedRequested =
    normalizeText(
      refund
        ?.speed_requested
    ) ||
    refundRecord
      ?.speedRequested ||
    "normal";

  refundRecord
    .speedProcessed =
    normalizeText(
      refund
        ?.speed_processed
    ) ||
    refundRecord
      ?.speedProcessed ||
    "";

  refundRecord
    .gatewayCreatedAt =
    getGatewayCreatedAt(
      refund
    ) ||
    refundRecord
      ?.gatewayCreatedAt ||
    null;

  refundRecord.arn =
    normalizeText(
      refund
        ?.acquirer_data
        ?.arn
    ) ||
    refundRecord
      ?.arn ||
    "";

  refundRecord.rrn =
    normalizeText(
      refund
        ?.acquirer_data
        ?.rrn
    ) ||
    refundRecord
      ?.rrn ||
    "";

  refundRecord.utr =
    normalizeText(
      refund
        ?.acquirer_data
        ?.utr
    ) ||
    refundRecord
      ?.utr ||
    "";

  if (
    shouldApplyRefundStatus({
      currentStatus,

      incomingStatus,
    })
  ) {
    refundRecord.status =
      incomingStatus;
  }

  const effectiveStatus =
    normalizeText(
      refundRecord
        ?.status
    ).toLowerCase();

  if (
    effectiveStatus ===
    "processed"
  ) {
    refundRecord
      .processedAt =
      refundRecord
        ?.processedAt ||
      effectiveDate;

    refundRecord
      .failedAt =
      null;

    refundRecord
      .failureCode =
      "";

    refundRecord
      .failureDescription =
      "";
  }

  if (
    effectiveStatus ===
    "failed"
  ) {
    refundRecord
      .failedAt =
      refundRecord
        ?.failedAt ||
      effectiveDate;

    refundRecord
      .failureCode =
      normalizeText(
        refund
          ?.error_code
      );

    refundRecord
      .failureDescription =
      normalizeText(
        refund
          ?.error_description ||
        refund
          ?.error_reason
      ) ||
      "Razorpay refund failed.";
  }

  const processedTotalPaise =
    getProcessedRefundTotalPaise(
      order
    );

  const orderGrandTotal =
    Number(
      order
        ?.totals
        ?.grandTotal ||
      0
    );

  const refundedAmount =
    Math.min(
      processedTotalPaise /
        PAISE_PER_RUPEE,

      orderGrandTotal
    );

  order.payment
    .refundedAmount =
    Math.max(
      0,
      refundedAmount
    );

  order.payment
    .lastReconciledAt =
    now;

  /*
   * FULL REFUND
   */
  if (
    processedTotalPaise >=
    expectedAmount
  ) {
    order.payment.status =
      PAYMENT_STATUSES
        .REFUNDED;

    order.payment
      .refundStatus =
      "full";

    order.payment
      .gatewayStatus =
      "refunded";

    order.payment
      .refundedAt =
      refundRecord
        ?.processedAt ||
      effectiveDate;

    order.payment
      .requiresReview =
      false;

    order.payment
      .reviewReason =
      "";

    pushPaymentHistory({
      order,

      status:
        PAYMENT_STATUSES
          .REFUNDED,

      note:
        "Full Razorpay refund processed successfully through webhook.",

      transactionId:
        refundId,

      changedAt:
        effectiveDate,
    });

    return;
  }

  /*
   * PARTIAL REFUND
   */
  if (
    processedTotalPaise >
    0
  ) {
    if (
      order.payment
        ?.status !==
      PAYMENT_STATUSES
        .REFUNDED
    ) {
      order.payment.status =
        PAYMENT_STATUSES
          .PAID;
    }

    order.payment
      .refundStatus =
      "partial";

    order.payment
      .gatewayStatus =
      "partially_refunded";

    order.payment
      .refundedAt =
      effectiveDate;

    pushPaymentHistory({
      order,

      status:
        PAYMENT_STATUSES
          .PAID,

      note:
        "A Razorpay partial refund was processed.",

      transactionId:
        refundId,

      changedAt:
        effectiveDate,
    });

    return;
  }

  /*
   * REFUND PENDING
   */
  if (
    effectiveStatus ===
      "pending" ||
    effectiveStatus ===
      "initiating"
  ) {
    order.payment
      .refundStatus =
      "pending";

    order.payment
      .gatewayStatus =
      "refund_pending";

    pushPaymentHistory({
      order,

      status:
        PAYMENT_STATUSES
          .PAID,

      note:
        "Razorpay refund created and awaiting processing.",

      transactionId:
        refundId,

      changedAt:
        effectiveDate,
    });

    return;
  }

  /*
   * REFUND FAILED
   */
  if (
    effectiveStatus ===
    "failed"
  ) {
    if (
      order.payment
        ?.status !==
      PAYMENT_STATUSES
        .REFUNDED
    ) {
      order.payment.status =
        PAYMENT_STATUSES
          .PAID;
    }

    order.payment
      .refundStatus =
      "failed";

    order.payment
      .gatewayStatus =
      "refund_failed";

    pushPaymentHistory({
      order,

      status:
        PAYMENT_STATUSES
          .PAID,

      note:
        refundRecord
          ?.failureDescription ||
        "Razorpay refund failed.",

      transactionId:
        refundId,

      changedAt:
        effectiveDate,
    });
  }
}

async function processRefundEvent({
  eventName,
  payload,
}) {
  const refund =
    getRefundEntity(
      payload
    );

  if (
    !refund
  ) {
    throw createHttpError(
      `${eventName} webhook does not contain a refund entity.`,
      400
    );
  }

  const payment =
    getPaymentEntity(
      payload
    );

  const order =
    await findOrderForRefundEvent({
      refund,

      payment,
    });

  if (
    !order
  ) {
    console.warn(
      "Refund webhook local order not found:",
      {
        eventName,

        refundId:
          normalizeText(
            refund?.id
          ),

        paymentId:
          normalizeText(
            refund
              ?.payment_id ||
            payment?.id
          ),
      }
    );

    /*
     * Return success for old/external test
     * transactions that are not ours.
     */
    return {
      ignored:
        true,

      reason:
        "local_order_not_found",
    };
  }

  ensureOrderCollections(
    order
  );

  const {
    refundId,

    paymentId,

    amountPaise,

    expectedAmount,
  } =
    validateRefundEntity({
      order,

      refund,

      payment,
    });

  const refundRecord =
    findOrCreateRefundRecord({
      order,

      refund,

      eventName,

      paymentId,

      refundId,

      amountPaise,

      expectedAmount,
    });

  applyRefundEntity({
    order,

    refundRecord,

    refund,

    eventDate:
      getPayloadDate(
        payload
      ),

    expectedAmount,
  });

  await order
    .save();

  console.log(
    "Razorpay refund webhook synchronized:",
    {
      eventName,

      orderNumber:
        order
          .orderNumber,

      paymentId,

      refundId,

      gatewayRefundStatus:
        refund?.status,

      localRefundStatus:
        refundRecord
          ?.status,

      localPaymentStatus:
        order.payment
          ?.status,

      localPaymentRefundStatus:
        order.payment
          ?.refundStatus,
    }
  );

  return {
    ignored:
      false,

    orderNumber:
      order
        .orderNumber,

    paymentId,

    refundId,

    refundStatus:
      refundRecord
        ?.status,

    paymentStatus:
      order.payment
        ?.status,

    paymentRefundStatus:
      order.payment
        ?.refundStatus,
  };
}

/*
 * POST
 * /api/webhooks/razorpay
 */
export async function handleRazorpayWebhook(
  request,
  response
) {
  let eventRecord =
    null;

  try {
    const rawBody =
      request.body;

    const receivedSignature =
      normalizeText(
        request.get(
          "x-razorpay-signature"
        )
      );

    if (
      !receivedSignature
    ) {
      return response
        .status(
          401
        )
        .json({
          success:
            false,

          message:
            "Razorpay webhook signature is missing.",
        });
    }

    if (
      !verifyWebhookSignature({
        rawBody,

        receivedSignature,
      })
    ) {
      return response
        .status(
          401
        )
        .json({
          success:
            false,

          message:
            "Invalid Razorpay webhook signature.",
        });
    }

    let payload;

    try {
      payload =
        JSON.parse(
          rawBody
            .toString(
              "utf8"
            )
        );
    } catch {
      return response
        .status(
          400
        )
        .json({
          success:
            false,

          message:
            "Razorpay webhook payload is not valid JSON.",
        });
    }

    const eventName =
      normalizeText(
        payload?.event
      );

    if (
      !eventName
    ) {
      return response
        .status(
          400
        )
        .json({
          success:
            false,

          message:
            "Webhook event name is missing.",
        });
    }

    const headerEventId =
      normalizeText(
        request.get(
          "x-razorpay-event-id"
        )
      );

    const eventId =
      headerEventId ||
      createFallbackEventId(
        rawBody
      );

    const entityId =
      getEntityId(
        payload
      );

    const claim =
      await claimWebhookEvent({
        eventId,

        eventName,

        entityId,

        payloadCreatedAt:
          getPayloadDate(
            payload
          ),
      });

    eventRecord =
      claim.record;

    if (
      !claim
        .shouldProcess
    ) {
      return response
        .status(
          200
        )
        .json({
          success:
            true,

          duplicate:
            true,

          message:
            "Webhook event has already been received or is currently being processed.",
        });
    }

    let result = {
      ignored:
        true,

      reason:
        "unsupported_event",
    };

    if (
      SUPPORTED_EVENTS
        .has(
          eventName
        )
    ) {
      if (
        eventName
          .startsWith(
            "refund."
          )
      ) {
        result =
          await processRefundEvent({
            eventName,

            payload,
          });
      } else {
        result =
          await processPaymentEvent({
            eventName,

            payload,
          });
      }
    }

    await markEventProcessed(
      eventRecord
    );

    console.log(
      "Razorpay webhook processed:",
      {
        eventId,

        eventName,

        entityId,

        result,
      }
    );

    return response
      .status(
        200
      )
      .json({
        success:
          true,

        event:
          eventName,

        data:
          result,
      });
  } catch (
    error
  ) {
    console.error(
      "Razorpay webhook error:",
      {
        message:
          error
            ?.message,

        statusCode:
          error
            ?.statusCode,

        stack:
          error
            ?.stack,
      }
    );

    if (
      eventRecord
    ) {
      try {
        await markEventFailed(
          eventRecord,

          error
        );
      } catch (
        recordError
      ) {
        console.error(
          "Webhook failure record could not be updated:",
          {
            message:
              recordError
                ?.message,

            stack:
              recordError
                ?.stack,
          }
        );
      }
    }

    return response
      .status(
        error
          ?.statusCode ||
        500
      )
      .json({
        success:
          false,

        message:
          error
            ?.message ||
          "Razorpay webhook processing failed.",
      });
  }
}