import Order from "../models/Order.js";

const PAISE_PER_RUPEE = 100;
const RAZORPAY_CURRENCY = "INR";

function normalizeText(value) {
  return String(value || "").trim();
}

function createHttpError(message, statusCode = 400) {
  const error = new Error(message);

  error.statusCode = statusCode;

  return error;
}

/*
 * -------------------------------------------------------
 * IDEMPOTENCY KEY
 * -------------------------------------------------------
 */

function buildIdempotencyKey({
  order,
  attempt,
}) {
  const orderId =
    normalizeText(
      order?._id
    );

  const normalizedAttempt =
    Number.parseInt(
      attempt,
      10
    );

  if (!orderId) {
    throw createHttpError(
      "Order ID is required to generate a refund idempotency key.",
      500
    );
  }

  if (
    !Number.isInteger(
      normalizedAttempt
    ) ||
    normalizedAttempt < 1
  ) {
    throw createHttpError(
      "A valid refund-attempt number is required.",
      500
    );
  }

  const key =
    `refund_full_${orderId}_${normalizedAttempt}`
      .replace(
        /[^a-zA-Z0-9_-]/g,
        "_"
      )
      .slice(
        0,
        100
      );

  if (
    key.length < 10
  ) {
    throw createHttpError(
      "Could not generate a valid refund idempotency key.",
      500
    );
  }

  return key;
}

/*
 * -------------------------------------------------------
 * RAZORPAY AUTHORIZATION
 * -------------------------------------------------------
 */

function getRazorpayAuthorization() {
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
    throw createHttpError(
      "Razorpay API credentials are missing.",
      500
    );
  }

  return `Basic ${Buffer.from(
    `${keyId}:${keySecret}`
  ).toString(
    "base64"
  )}`;
}

/*
 * -------------------------------------------------------
 * GATEWAY ERROR
 * -------------------------------------------------------
 */

function getGatewayErrorMessage(
  payload
) {
  const gatewayError =
    payload?.error ||
    {};

  return (
    [
      gatewayError
        .description,

      gatewayError
        .reason,

      gatewayError
        .code,

      gatewayError
        .field,
    ]
      .filter(
        Boolean
      )
      .join(
        " | "
      ) ||
    "Razorpay could not process the request."
  );
}

/*
 * -------------------------------------------------------
 * REFUND RECEIPT
 * -------------------------------------------------------
 */

function buildRefundReceipt(
  orderNumber,
  attempt
) {
  const cleanOrderNumber =
    normalizeText(
      orderNumber
    )
      .replace(
        /[^a-zA-Z0-9_-]/g,
        ""
      )
      .slice(
        -25
      );

  return `RFND-${cleanOrderNumber}-${attempt}`
    .slice(
      0,
      40
    );
}

/*
 * -------------------------------------------------------
 * REFUND COLLECTIONS
 * -------------------------------------------------------
 */

function ensureRefundCollections(
  order
) {
  if (
    !Array.isArray(
      order.refunds
    )
  ) {
    order.refunds =
      [];
  }

  if (
    !Array.isArray(
      order.paymentHistory
    )
  ) {
    order.paymentHistory =
      [];
  }
}

/*
 * -------------------------------------------------------
 * LEGACY REFUND CLEANUP
 * -------------------------------------------------------
 */

function markLegacyRejectedAttemptsFailed(
  order
) {
  let changed =
    false;

  const now =
    new Date();

  for (
    const refund of
    order.refunds ||
    []
  ) {
    const failureDescription =
      normalizeText(
        refund
          ?.failureDescription
      ).toLowerCase();

    const isDefiniteLegacyRejection =
      refund?.type ===
        "full" &&
      refund?.status ===
        "initiating" &&
      !normalizeText(
        refund
          ?.refundId
      ) &&
      (
        failureDescription
          .includes(
            "invalid request"
          ) ||
        failureDescription
          .includes(
            "idempotency key"
          )
      );

    if (
      isDefiniteLegacyRejection
    ) {
      refund.status =
        "failed";

      refund.failedAt =
        refund.failedAt ||
        now;

      changed =
        true;
    }
  }

  return changed;
}

/*
 * -------------------------------------------------------
 * ACTIVE FULL REFUND
 * -------------------------------------------------------
 */

function findActiveFullRefund(
  order
) {
  return (
    order.refunds ||
    []
  ).find(
    (refund) =>
      refund.type ===
        "full" &&
      [
        "initiating",
        "pending",
        "processed",
      ].includes(
        refund.status
      )
  );
}

function findLatestFullRefund(
  order
) {
  return [
    ...(
      order.refunds ||
      []
    ),
  ]
    .reverse()
    .find(
      (refund) =>
        refund?.type ===
        "full"
    );
}

/*
 * -------------------------------------------------------
 * PAYMENT HISTORY IDEMPOTENCY
 * -------------------------------------------------------
 */

function paymentHistoryExists({
  order,
  status,
  transactionId,
}) {
  return (
    order.paymentHistory ||
    []
  ).some(
    (entry) =>
      normalizeText(
        entry.status
      ) ===
        status &&
      normalizeText(
        entry.transactionId
      ) ===
        transactionId
  );
}

/*
 * -------------------------------------------------------
 * APPLY RAZORPAY REFUND ENTITY
 * -------------------------------------------------------
 */

function applyRefundEntity({
  order,
  refundRecord,
  refundEntity,
  actorUserId,
}) {
  const gatewayStatus =
    normalizeText(
      refundEntity
        ?.status
    ).toLowerCase();

  const refundId =
    normalizeText(
      refundEntity
        ?.id
    );

  const gatewayAmountPaise =
    Number(
      refundEntity
        ?.amount ||
      0
    );

  const now =
    new Date();

  refundRecord.refundId =
    refundId;

  refundRecord.status =
    [
      "pending",
      "processed",
      "failed",
    ].includes(
      gatewayStatus
    )
      ? gatewayStatus
      : "pending";

  if (
    Number.isFinite(
      gatewayAmountPaise
    ) &&
    gatewayAmountPaise >
      0
  ) {
    refundRecord.amountPaise =
      gatewayAmountPaise;

    refundRecord.amount =
      gatewayAmountPaise /
      PAISE_PER_RUPEE;
  }

  refundRecord.speedRequested =
    normalizeText(
      refundEntity
        ?.speed_requested
    ) ||
    "normal";

  refundRecord.speedProcessed =
    normalizeText(
      refundEntity
        ?.speed_processed
    );

  refundRecord.gatewayCreatedAt =
    refundEntity
      ?.created_at
      ? new Date(
          Number(
            refundEntity
              .created_at
          ) *
            1000
        )
      : now;

  refundRecord.arn =
    normalizeText(
      refundEntity
        ?.acquirer_data
        ?.arn
    );

  refundRecord.rrn =
    normalizeText(
      refundEntity
        ?.acquirer_data
        ?.rrn
    );

  refundRecord.utr =
    normalizeText(
      refundEntity
        ?.acquirer_data
        ?.utr
    );

  /*
   * -----------------------------------------------------
   * REFUND PROCESSED
   * -----------------------------------------------------
   */

  if (
    gatewayStatus ===
    "processed"
  ) {
    refundRecord.processedAt =
      now;

    refundRecord.failedAt =
      null;

    refundRecord.failureCode =
      "";

    refundRecord.failureDescription =
      "";

    order.payment.status =
      "refunded";

    order.payment.refundStatus =
      "full";

    order.payment.refundedAmount =
      refundRecord.amount;

    order.payment.refundedAt =
      now;

    order.payment.gatewayStatus =
      "refunded";

    if (
      refundId &&
      !paymentHistoryExists({
        order,

        status:
          "refunded",

        transactionId:
          refundId,
      })
    ) {
      order.paymentHistory.push({
        status:
          "refunded",

        note:
          "Full Razorpay refund processed successfully.",

        transactionId:
          refundId,

        changedBy:
          actorUserId ||
          null,

        changedAt:
          now,
      });
    }

    return;
  }

  /*
   * -----------------------------------------------------
   * REFUND FAILED
   * -----------------------------------------------------
   */

  if (
    gatewayStatus ===
    "failed"
  ) {
    refundRecord.failedAt =
      now;

    refundRecord.failureCode =
      normalizeText(
        refundEntity
          ?.error_code
      );

    refundRecord.failureDescription =
      normalizeText(
        refundEntity
          ?.error_description ||
        refundEntity
          ?.error_reason
      ) ||
      "Razorpay refund failed.";

    order.payment.refundStatus =
      "failed";

    order.payment.gatewayStatus =
      "refund_failed";

    return;
  }

  /*
   * -----------------------------------------------------
   * REFUND PENDING
   * -----------------------------------------------------
   */

  order.payment.refundStatus =
    "pending";

  order.payment.gatewayStatus =
    "refund_pending";

  if (
    refundId &&
    !paymentHistoryExists({
      order,

      status:
        "paid",

      transactionId:
        refundId,
    })
  ) {
    order.paymentHistory.push({
      status:
        "paid",

      note:
        "Full Razorpay refund initiated and awaiting processing.",

      transactionId:
        refundId,

      changedBy:
        actorUserId ||
        null,

      changedAt:
        now,
    });
  }
}

/*
 * -------------------------------------------------------
 * FETCH RAZORPAY PAYMENT
 * -------------------------------------------------------
 */

async function fetchRazorpayPayment(
  paymentId
) {
  const response =
    await fetch(
      `https://api.razorpay.com/v1/payments/${encodeURIComponent(
        paymentId
      )}`,
      {
        method:
          "GET",

        headers: {
          Authorization:
            getRazorpayAuthorization(),

          Accept:
            "application/json",
        },
      }
    );

  const payload =
    await response
      .json()
      .catch(
        () => ({})
      );

  if (
    !response.ok
  ) {
    const error =
      createHttpError(
        getGatewayErrorMessage(
          payload
        ),

        response.status >=
            400 &&
          response.status <
            500
          ? response.status
          : 502
      );

    error.gatewayPayload =
      payload;

    throw error;
  }

  return payload;
}

/*
 * -------------------------------------------------------
 * FETCH RAZORPAY REFUND
 * -------------------------------------------------------
 */

async function fetchRazorpayRefund(
  refundId
) {
  const normalizedRefundId =
    normalizeText(
      refundId
    );

  if (
    !/^rfnd_[A-Za-z0-9]+$/.test(
      normalizedRefundId
    )
  ) {
    throw createHttpError(
      "The stored Razorpay refund ID is invalid.",
      400
    );
  }

  const response =
    await fetch(
      `https://api.razorpay.com/v1/refunds/${encodeURIComponent(
        normalizedRefundId
      )}`,
      {
        method:
          "GET",

        headers: {
          Authorization:
            getRazorpayAuthorization(),

          Accept:
            "application/json",
        },
      }
    );

  const payload =
    await response
      .json()
      .catch(
        () => ({})
      );

  if (
    !response.ok
  ) {
    const error =
      createHttpError(
        getGatewayErrorMessage(
          payload
        ),

        response.status >=
            400 &&
          response.status <
            500
          ? response.status
          : 502
      );

    error.gatewayPayload =
      payload;

    throw error;
  }

  return payload;
}

/*
 * -------------------------------------------------------
 * VALIDATE RAZORPAY PAYMENT
 * -------------------------------------------------------
 */

function validateGatewayPayment({
  order,
  gatewayPayment,
  grandTotal,
}) {
  const paymentId =
    normalizeText(
      gatewayPayment
        ?.id
    );

  const localGatewayOrderId =
    normalizeText(
      order.payment
        ?.razorpayOrderId
    );

  const gatewayOrderId =
    normalizeText(
      gatewayPayment
        ?.order_id
    );

  const gatewayStatus =
    normalizeText(
      gatewayPayment
        ?.status
    ).toLowerCase();

  const refundStatus =
    normalizeText(
      gatewayPayment
        ?.refund_status
    ).toLowerCase();

  const paymentAmountPaise =
    Number(
      gatewayPayment
        ?.amount ||
      0
    );

  const refundedAmountPaise =
    Number(
      gatewayPayment
        ?.amount_refunded ||
      0
    );

  const expectedAmountPaise =
    Math.round(
      Number(
        grandTotal ||
        0
      ) *
        PAISE_PER_RUPEE
    );

  if (
    !paymentId.startsWith(
      "pay_"
    )
  ) {
    throw createHttpError(
      "Razorpay returned an invalid payment identifier.",
      502
    );
  }

  /*
   * Already fully refunded at gateway.
   */
  if (
    refundStatus ===
      "full" ||
    (
      paymentAmountPaise >
        0 &&
      refundedAmountPaise >=
        paymentAmountPaise
    )
  ) {
    throw createHttpError(
      "This Razorpay payment has already been fully refunded.",
      409
    );
  }

  /*
   * Partial refund protection.
   */
  if (
    refundStatus ===
      "partial" ||
    refundedAmountPaise >
      0
  ) {
    throw createHttpError(
      "This payment has already been partially refunded. Use the partial-refund workflow instead.",
      409
    );
  }

  if (
    gatewayStatus !==
      "captured" ||
    gatewayPayment
      ?.captured !==
      true
  ) {
    throw createHttpError(
      `Razorpay payment is not captured. Current status: ${
        gatewayStatus ||
        "unknown"
      }.`,
      409
    );
  }

  if (
    localGatewayOrderId &&
    gatewayOrderId &&
    gatewayOrderId !==
      localGatewayOrderId
  ) {
    throw createHttpError(
      "The Razorpay payment does not belong to this order.",
      409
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
      "The Razorpay payment currency does not match this order.",
      409
    );
  }

  if (
    paymentAmountPaise !==
    expectedAmountPaise
  ) {
    throw createHttpError(
      "The Razorpay payment amount does not match the local order total.",
      409
    );
  }
}

/*
 * -------------------------------------------------------
 * SEND FULL REFUND
 * -------------------------------------------------------
 */

async function sendFullRefundRequest({
  paymentId,
  idempotencyKey,
  receipt,
  orderNumber,
  reason,
  actorUserId,
}) {
  const refundBody = {
    speed:
      "normal",

    receipt:
      normalizeText(
        receipt
      ),

    notes: {
      orderNumber:
        normalizeText(
          orderNumber
        ).slice(
          0,
          250
        ),

      reason:
        normalizeText(
          reason
        ).slice(
          0,
          250
        ),
    },
  };

  if (
    actorUserId
  ) {
    refundBody
      .notes
      .initiatedBy =
      normalizeText(
        actorUserId
      ).slice(
        0,
        250
      );
  }

  const response =
    await fetch(
      `https://api.razorpay.com/v1/payments/${encodeURIComponent(
        paymentId
      )}/refund`,
      {
        method:
          "POST",

        headers: {
          Authorization:
            getRazorpayAuthorization(),

          "Content-Type":
            "application/json",

          Accept:
            "application/json",

          "X-Refund-Idempotency":
            idempotencyKey,
        },

        body:
          JSON.stringify(
            refundBody
          ),
      }
    );

  const payload =
    await response
      .json()
      .catch(
        () => ({})
      );

  if (
    !response.ok
  ) {
    console.error(
      "Razorpay refund rejection:",
      {
        status:
          response.status,

        paymentId,

        payload,
      }
    );

    const error =
      createHttpError(
        getGatewayErrorMessage(
          payload
        ),

        response.status >=
            400 &&
          response.status <
            500
          ? response.status
          : 502
      );

    error.gatewayPayload =
      payload;

    throw error;
  }

  return payload;
}

/*
 * =======================================================
 * REUSABLE FULL RAZORPAY REFUND ENGINE
 * =======================================================
 *
 * Used by:
 *
 * 1. Admin refund
 * 2. Customer paid-order cancellation
 *
 * This keeps ALL Razorpay refund behavior in one place.
 */

export async function createFullRazorpayRefund({
  orderNumber,
  reason,
  initiatedByUserId = null,
}) {
  const normalizedOrderNumber =
    normalizeText(
      orderNumber
    );

  const normalizedReason =
    normalizeText(
      reason
    );

  /*
   * -----------------------------------------------------
   * INPUT VALIDATION
   * -----------------------------------------------------
   */

  if (
    !normalizedOrderNumber
  ) {
    throw createHttpError(
      "Order number is required.",
      400
    );
  }

  if (
    normalizedReason.length <
    5
  ) {
    throw createHttpError(
      "Please provide a clear refund reason.",
      400
    );
  }

  if (
    normalizedReason.length >
    500
  ) {
    throw createHttpError(
      "Refund reason cannot exceed 500 characters.",
      400
    );
  }

  /*
   * -----------------------------------------------------
   * LOAD ORDER
   * -----------------------------------------------------
   */

  const order =
    await Order.findOne({
      orderNumber:
        normalizedOrderNumber,
    });

  if (!order) {
    throw createHttpError(
      "Order could not be found.",
      404
    );
  }

  ensureRefundCollections(
    order
  );

  /*
   * Fix old definitely-rejected attempts.
   */
  if (
    markLegacyRejectedAttemptsFailed(
      order
    )
  ) {
    await order.save();
  }

  /*
   * -----------------------------------------------------
   * IDEMPOTENT LOCAL STATE
   * -----------------------------------------------------
   *
   * IMPORTANT:
   *
   * Check existing refund BEFORE checking:
   *
   * payment.status === "paid"
   *
   * because after successful refund:
   *
   * payment.status = "refunded"
   */

  let refundRecord =
    findActiveFullRefund(
      order
    );

  if (
    refundRecord
      ?.status ===
    "processed"
  ) {
    return {
      statusCode:
        200,

      message:
        "This payment has already been fully refunded.",

      data: {
        refund:
          refundRecord,

        order,
      },
    };
  }

  if (
    refundRecord
      ?.status ===
      "pending" &&
    refundRecord
      ?.refundId
  ) {
    return {
      statusCode:
        200,

      message:
        "A full refund is already being processed.",

      data: {
        refund:
          refundRecord,

        order,
      },
    };
  }

  /*
   * Defensive support for old data where
   * payment says refunded but refund array
   * may not contain a complete record.
   */
  if (
    order.payment
      ?.status ===
      "refunded" ||
    order.payment
      ?.refundStatus ===
      "full"
  ) {
    return {
      statusCode:
        200,

      message:
        "This payment has already been fully refunded.",

      data: {
        refund:
          findLatestFullRefund(
            order
          ) ||
          null,

        order,
      },
    };
  }

  /*
   * -----------------------------------------------------
   * PAYMENT METHOD
   * -----------------------------------------------------
   */

  if (
    order.payment
      ?.method !==
    "razorpay"
  ) {
    throw createHttpError(
      "Only Razorpay payments can be refunded through this workflow.",
      400
    );
  }

  /*
   * -----------------------------------------------------
   * PAYMENT STATUS
   * -----------------------------------------------------
   */

  if (
    order.payment
      ?.status !==
    "paid"
  ) {
    throw createHttpError(
      "Only a successfully paid order can be refunded.",
      409
    );
  }

  /*
   * -----------------------------------------------------
   * PAYMENT ID
   * -----------------------------------------------------
   */

  const paymentId =
    normalizeText(
      order.payment
        ?.razorpayPaymentId ||
      order.payment
        ?.transactionId
    );

  if (
    !paymentId
  ) {
    throw createHttpError(
      "The Razorpay payment ID is missing from this order.",
      400
    );
  }

  if (
    !/^pay_[A-Za-z0-9]+$/.test(
      paymentId
    )
  ) {
    throw createHttpError(
      `Invalid Razorpay payment ID: ${paymentId}. A refund requires an ID beginning with pay_.`,
      400
    );
  }

  /*
   * -----------------------------------------------------
   * AMOUNT
   * -----------------------------------------------------
   */

  const grandTotal =
    Number(
      order.totals
        ?.grandTotal
    );

  if (
    !Number.isFinite(
      grandTotal
    ) ||
    grandTotal <= 0
  ) {
    throw createHttpError(
      "The order has an invalid refund amount.",
      400
    );
  }

  const amountPaise =
    Math.round(
      grandTotal *
      PAISE_PER_RUPEE
    );

  /*
   * -----------------------------------------------------
   * VERIFY REAL PAYMENT
   * -----------------------------------------------------
   */

  const gatewayPayment =
    await fetchRazorpayPayment(
      paymentId
    );

  console.log(
    "Razorpay refund payment check:",
    {
      localOrderNumber:
        order.orderNumber,

      paymentId:
        gatewayPayment
          .id,

      gatewayOrderId:
        gatewayPayment
          .order_id,

      status:
        gatewayPayment
          .status,

      captured:
        gatewayPayment
          .captured,

      amount:
        gatewayPayment
          .amount,

      amountRefunded:
        gatewayPayment
          .amount_refunded,

      refundStatus:
        gatewayPayment
          .refund_status,

      currency:
        gatewayPayment
          .currency,
    }
  );

  validateGatewayPayment({
    order,
    gatewayPayment,
    grandTotal,
  });

  /*
   * -----------------------------------------------------
   * CREATE LOCAL REFUND ATTEMPT
   * -----------------------------------------------------
   */

  if (
    !refundRecord
  ) {
    const failedAttempts =
      order.refunds.filter(
        (refund) =>
          refund.type ===
            "full" &&
          refund.status ===
            "failed"
      ).length;

    const attempt =
      failedAttempts +
      1;

    const idempotencyKey =
      buildIdempotencyKey({
        order,
        attempt,
      });

    order.refunds.push({
      type:
        "full",

      idempotencyKey,

      paymentId,

      amount:
        grandTotal,

      amountPaise,

      currency:
        RAZORPAY_CURRENCY,

      status:
        "initiating",

      reason:
        normalizedReason,

      receipt:
        buildRefundReceipt(
          order.orderNumber,
          attempt
        ),

      speedRequested:
        "normal",

      initiatedBy:
        initiatedByUserId ||
        null,

      requestedAt:
        new Date(),
    });

    /*
     * Critical:
     *
     * Save idempotency key BEFORE contacting Razorpay.
     */
    await order.save();

    refundRecord =
      order.refunds
        .at(
          -1
        );
  }

  /*
   * -----------------------------------------------------
   * VALIDATE / REPAIR IDEMPOTENCY KEY
   * -----------------------------------------------------
   */

  let idempotencyKey =
    normalizeText(
      refundRecord
        ?.idempotencyKey
    );

  if (
    idempotencyKey.length <
      10 &&
    !refundRecord
      ?.refundId
  ) {
    const attempt =
      Math.max(
        order.refunds
          ?.length ||
        1,
        1
      );

    idempotencyKey =
      buildIdempotencyKey({
        order,
        attempt,
      });

    refundRecord
      .idempotencyKey =
      idempotencyKey;

    await order.save();
  }

  if (
    idempotencyKey.length <
    10
  ) {
    throw createHttpError(
      "The stored refund idempotency key is invalid.",
      500
    );
  }

  /*
   * -----------------------------------------------------
   * SEND REFUND
   * -----------------------------------------------------
   */

  let refundEntity;

  try {
    refundEntity =
      await sendFullRefundRequest({
        paymentId,

        idempotencyKey,

        receipt:
          refundRecord
            .receipt,

        orderNumber:
          order.orderNumber,

        reason:
          refundRecord
            .reason,

        actorUserId:
          initiatedByUserId,
      });
  } catch (
    error
  ) {
    refundRecord
      .failureDescription =
      normalizeText(
        error.message
      ).slice(
        0,
        1000
      );

    /*
     * Definitive non-409 4xx:
     * create a new attempt next time.
     *
     * 409:
     * keep current idempotent request alive.
     */
    if (
      error
        ?.statusCode >=
        400 &&
      error
        ?.statusCode <
        500 &&
      error
        ?.statusCode !==
        409
    ) {
      refundRecord.status =
        "failed";

      refundRecord.failedAt =
        new Date();

      refundRecord.failureCode =
        normalizeText(
          error
            ?.gatewayPayload
            ?.error
            ?.code
        );
    }

    await order.save();

    throw error;
  }

  /*
   * -----------------------------------------------------
   * APPLY TRUSTED RAZORPAY RESPONSE
   * -----------------------------------------------------
   */

  applyRefundEntity({
    order,

    refundRecord,

    refundEntity,

    actorUserId:
      initiatedByUserId,
  });

  await order.save();

  /*
   * -----------------------------------------------------
   * LOAD UPDATED ORDER
   * -----------------------------------------------------
   */

  const updatedOrder =
    await Order.findOne({
      orderNumber:
        normalizedOrderNumber,
    })
      .populate({
        path:
          "refunds.initiatedBy",

        select:
          "name email role",
      })
      .populate({
        path:
          "paymentHistory.changedBy",

        select:
          "name email role",
      })
      .lean();

  if (
    !updatedOrder
  ) {
    throw createHttpError(
      "The refund was created, but the updated order could not be loaded.",
      500
    );
  }

  const updatedRefund =
    updatedOrder
      .refunds
      .find(
        (refund) =>
          normalizeText(
            refund
              .idempotencyKey
          ) ===
          idempotencyKey
      );

  /*
   * -----------------------------------------------------
   * SHARED RESPONSE
   * -----------------------------------------------------
   */

  return {
    statusCode:
      201,

    message:
      refundEntity
        ?.status ===
      "processed"
        ? "Full refund processed successfully."
        : "Full refund was submitted to Razorpay.",

    data: {
      refund:
        updatedRefund ||
        updatedOrder
          .refunds
          .at(
            -1
          ),

      order:
        updatedOrder,
    },
  };
}

/*
 * =======================================================
 * ADMIN FULL REFUND
 * =======================================================
 *
 * POST
 * /api/admin/orders/:orderNumber/refund
 */

export async function createAdminFullRefund(
  request,
  response
) {
  try {
    const result =
      await createFullRazorpayRefund({
        orderNumber:
          request.params
            ?.orderNumber,

        reason:
          request.body
            ?.reason,

        initiatedByUserId:
          request.user
            ?._id ||
          null,
      });

    return response
      .status(
        result.statusCode
      )
      .json({
        success:
          true,

        message:
          result.message,

        data:
          result.data,
      });
  } catch (
    error
  ) {
    console.error(
      "Create admin refund error:",
      {
        message:
          error?.message,

        statusCode:
          error
            ?.statusCode,

        gateway:
          error
            ?.gatewayPayload,

        stack:
          error?.stack,
      }
    );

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
          "The refund could not be created.",
      });
  }
}

/*
 * =======================================================
 * ADMIN REFUND RECONCILIATION
 * =======================================================
 *
 * POST
 * /api/admin/orders/:orderNumber/refund/reconcile
 */

export async function reconcileAdminRefund(
  request,
  response
) {
  try {
    const orderNumber =
      normalizeText(
        request.params
          ?.orderNumber
      );

    if (
      !orderNumber
    ) {
      throw createHttpError(
        "Order number is required.",
        400
      );
    }

    /*
     * -----------------------------------------------------
     * LOAD ORDER
     * -----------------------------------------------------
     */

    const order =
      await Order.findOne({
        orderNumber,
      });

    if (
      !order
    ) {
      throw createHttpError(
        "Order could not be found.",
        404
      );
    }

    ensureRefundCollections(
      order
    );

    /*
     * -----------------------------------------------------
     * VERIFY PAYMENT METHOD
     * -----------------------------------------------------
     */

    if (
      order.payment
        ?.method !==
      "razorpay"
    ) {
      throw createHttpError(
        "Only Razorpay payments can be reconciled.",
        400
      );
    }

    /*
     * -----------------------------------------------------
     * PAYMENT ID
     * -----------------------------------------------------
     */

    const paymentId =
      normalizeText(
        order.payment
          ?.razorpayPaymentId ||
        order.payment
          ?.transactionId
      );

    if (
      !/^pay_[A-Za-z0-9]+$/.test(
        paymentId
      )
    ) {
      throw createHttpError(
        "The order does not contain a valid Razorpay payment ID.",
        400
      );
    }

    /*
     * -----------------------------------------------------
     * FIND LATEST REAL REFUND
     * -----------------------------------------------------
     */

    const refundRecord =
      [
        ...order.refunds,
      ]
        .reverse()
        .find(
          (refund) =>
            refund?.type ===
              "full" &&
            /^rfnd_[A-Za-z0-9]+$/.test(
              normalizeText(
                refund
                  ?.refundId
              )
            )
        );

    if (
      !refundRecord
    ) {
      throw createHttpError(
        "No Razorpay refund record was found for this order.",
        404
      );
    }

    const refundId =
      normalizeText(
        refundRecord
          .refundId
      );

    /*
     * -----------------------------------------------------
     * FETCH REAL REFUND
     * -----------------------------------------------------
     */

    const refundEntity =
      await fetchRazorpayRefund(
        refundId
      );

    /*
     * -----------------------------------------------------
     * VERIFY GATEWAY REFUND
     * -----------------------------------------------------
     */

    const gatewayRefundId =
      normalizeText(
        refundEntity
          ?.id
      );

    const gatewayPaymentId =
      normalizeText(
        refundEntity
          ?.payment_id
      );

    const gatewayCurrency =
      normalizeText(
        refundEntity
          ?.currency
      ).toUpperCase();

    const gatewayAmountPaise =
      Number(
        refundEntity
          ?.amount ||
        0
      );

    const expectedAmountPaise =
      Number(
        refundRecord
          ?.amountPaise ||
        Math.round(
          Number(
            refundRecord
              ?.amount ||
            order.totals
              ?.grandTotal ||
            0
          ) *
            PAISE_PER_RUPEE
        )
      );

    /*
     * Refund ID must match.
     */

    if (
      gatewayRefundId !==
      refundId
    ) {
      throw createHttpError(
        "Razorpay returned a different refund identifier.",
        409
      );
    }

    /*
     * Payment ID must match.
     */

    if (
      gatewayPaymentId !==
      paymentId
    ) {
      throw createHttpError(
        "The Razorpay refund does not belong to this order payment.",
        409
      );
    }

    /*
     * Currency must match.
     */

    if (
      gatewayCurrency !==
      RAZORPAY_CURRENCY
    ) {
      throw createHttpError(
        "The Razorpay refund currency does not match the order.",
        409
      );
    }

    /*
     * Amount must match.
     */

    if (
      expectedAmountPaise >
        0 &&
      gatewayAmountPaise !==
        expectedAmountPaise
    ) {
      throw createHttpError(
        "The Razorpay refund amount does not match the local refund amount.",
        409
      );
    }

    /*
     * -----------------------------------------------------
     * APPLY TRUSTED STATUS
     * -----------------------------------------------------
     */

    applyRefundEntity({
      order,

      refundRecord,

      refundEntity,

      actorUserId:
        request.user
          ?._id,
    });

    await order.save();

    /*
     * -----------------------------------------------------
     * LOAD UPDATED ORDER
     * -----------------------------------------------------
     */

    const updatedOrder =
      await Order.findOne({
        orderNumber,
      })
        .populate({
          path:
            "refunds.initiatedBy",

          select:
            "name email role",
        })
        .populate({
          path:
            "paymentHistory.changedBy",

          select:
            "name email role",
        })
        .lean();

    if (
      !updatedOrder
    ) {
      throw createHttpError(
        "The refund was reconciled, but the updated order could not be loaded.",
        500
      );
    }

    const updatedRefund =
      updatedOrder
        .refunds
        .find(
          (refund) =>
            normalizeText(
              refund
                .refundId
            ) ===
            refundId
        );

    console.log(
      "Razorpay refund reconciled:",
      {
        orderNumber,

        paymentId,

        refundId,

        gatewayStatus:
          refundEntity
            ?.status,

        localPaymentStatus:
          updatedOrder
            ?.payment
            ?.status,

        localRefundStatus:
          updatedOrder
            ?.payment
            ?.refundStatus,
      }
    );

    /*
     * -----------------------------------------------------
     * RESPONSE
     * -----------------------------------------------------
     */

    return response
      .status(
        200
      )
      .json({
        success:
          true,

        message:
          refundEntity
            ?.status ===
          "processed"
            ? "Refund reconciled successfully. The payment is now marked as refunded."
            : `Refund reconciliation completed. Current Razorpay status: ${
                refundEntity
                  ?.status ||
                "unknown"
              }.`,

        data: {
          refund:
            updatedRefund,

          order:
            updatedOrder,

          gatewayStatus:
            refundEntity
              ?.status,
        },
      });
  } catch (
    error
  ) {
    console.error(
      "Refund reconciliation error:",
      {
        message:
          error?.message,

        statusCode:
          error
            ?.statusCode,

        gateway:
          error
            ?.gatewayPayload,

        stack:
          error?.stack,
      }
    );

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
          "The refund status could not be reconciled.",
      });
  }
}