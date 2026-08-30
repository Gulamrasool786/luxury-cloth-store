import Order from "../models/Order.js";

const PAYMENT_STATUSES = [
  "unpaid",
  "pending",
  "paid",
  "failed",
  "expired",
  "refunded",
];

const PAYMENT_TRANSITIONS = {
  unpaid: [
    "pending",
    "paid",
    "failed",
  ],

  pending: [
    "paid",
    "failed",
  ],

  paid: [
    "refunded",
  ],

  failed: [
    "pending",
    "paid",
  ],
  expired:[],

  refunded: [],
};

const TAX_TYPES = [
  "none",
  "cgst_sgst",
  "igst",
];

const ALLOWED_PAYMENT_GATEWAYS = [
  "none",
  "razorpay",
];

function normalizeText(value) {
  return String(
    value || ""
  ).trim();
}

function roundMoney(value) {
  return (
    Math.round(
      (
        Number(value || 0) +
        Number.EPSILON
      ) * 100
    ) / 100
  );
}

function parseTaxRate(value) {
  const rate =
    Number(value);

  if (
    !Number.isFinite(rate) ||
    rate < 0 ||
    rate > 100
  ) {
    return 0;
  }

  return rate;
}

function calculateInclusiveTax({
  subtotal,
  rate,
  taxType,
}) {
  const normalizedSubtotal =
    roundMoney(subtotal);

  if (
    taxType === "none" ||
    rate <= 0
  ) {
    return {
      type: "none",
      includedInPrice: true,
      rate: 0,

      taxableAmount:
        normalizedSubtotal,

      taxAmount: 0,
      cgstAmount: 0,
      sgstAmount: 0,
      igstAmount: 0,
    };
  }

  const taxableAmount =
    roundMoney(
      normalizedSubtotal /
        (1 + rate / 100)
    );

  const taxAmount =
    roundMoney(
      normalizedSubtotal -
        taxableAmount
    );

  if (
    taxType ===
    "cgst_sgst"
  ) {
    const cgstAmount =
      roundMoney(
        taxAmount / 2
      );

    const sgstAmount =
      roundMoney(
        taxAmount -
          cgstAmount
      );

    return {
      type: "cgst_sgst",
      includedInPrice: true,
      rate,
      taxableAmount,
      taxAmount,
      cgstAmount,
      sgstAmount,
      igstAmount: 0,
    };
  }

  return {
    type: "igst",
    includedInPrice: true,
    rate,
    taxableAmount,
    taxAmount,
    cgstAmount: 0,
    sgstAmount: 0,
    igstAmount:
      taxAmount,
  };
}

function getSellerSnapshot() {
  return {
    businessName:
      normalizeText(
        process.env
          .SELLER_BUSINESS_NAME
      ) ||
      "ÉLÉGANCE LUXURY FASHION",

    email:
      normalizeText(
        process.env
          .SELLER_EMAIL
      ).toLowerCase(),

    phone:
      normalizeText(
        process.env
          .SELLER_PHONE
      ),

    gstin:
      normalizeText(
        process.env
          .SELLER_GSTIN
      ).toUpperCase(),

    addressLine1:
      normalizeText(
        process.env
          .SELLER_ADDRESS_LINE_1
      ),

    addressLine2:
      normalizeText(
        process.env
          .SELLER_ADDRESS_LINE_2
      ),

    city:
      normalizeText(
        process.env
          .SELLER_CITY
      ),

    state:
      normalizeText(
        process.env
          .SELLER_STATE
      ),

    postalCode:
      normalizeText(
        process.env
          .SELLER_POSTAL_CODE
      ),

    country:
      normalizeText(
        process.env
          .SELLER_COUNTRY
      ) || "India",
  };
}

function getBuyerSnapshot(order) {
  const shippingAddress =
    order.shippingAddress ||
    {};

  return {
    fullName:
      shippingAddress.fullName ||
      "Customer",

    email:
      shippingAddress.email ||
      "",

    phone:
      shippingAddress.phone ||
      "",

    addressLine1:
      shippingAddress.addressLine1 ||
      "",

    addressLine2:
      shippingAddress.addressLine2 ||
      "",

    city:
      shippingAddress.city ||
      "",

    state:
      shippingAddress.state ||
      "",

    postalCode:
      shippingAddress.postalCode ||
      "",

    country:
      shippingAddress.country ||
      "India",
  };
}

function getValidationMessage(
  error
) {
  if (
    error?.name !==
    "ValidationError"
  ) {
    return "";
  }

  return Object.values(
    error.errors || {}
  )
    .map(
      (validationError) =>
        validationError.message
    )
    .join(", ");
}

/*
 * PATCH
 * /api/admin/orders/:orderNumber/payment
 */
export async function updateAdminPaymentStatus(
  request,
  response
) {
  try {
    const orderNumber =
      normalizeText(
        request.params
          ?.orderNumber
      );

    const nextStatus =
      normalizeText(
        request.body?.status
      ).toLowerCase();

    const note =
      normalizeText(
        request.body?.note
      );

    const transactionId =
      normalizeText(
        request.body
          ?.transactionId
      );

    if (!orderNumber) {
      return response
        .status(400)
        .json({
          success: false,

          message:
            "Order number is required.",
        });
    }

    if (
      !PAYMENT_STATUSES.includes(
        nextStatus
      )
    ) {
      return response
        .status(400)
        .json({
          success: false,

          message:
            "The selected payment status is invalid.",
        });
    }

    const order =
      await Order.findOne({
        orderNumber,
      });

    if (!order) {
      return response
        .status(404)
        .json({
          success: false,

          message:
            "Order could not be found.",
        });
    }

    /*
     * Protect older orders that may not
     * have complete payment data.
     */
    if (!order.payment) {
      order.set(
        "payment",
        {
          method: "cod",
          status: "unpaid",
          paidAt: null,
          transactionId: "",
        }
      );
    }

    if(
      order.payment
      ?.method ===
      "razorpay" &&
      nextStatus ===
      "refunded"
    ){
      return response
      .status(400)
      .json({
        success:false,
        message:"Use the Razorpay refunde action to return money.Do not mark an online payment as refunded manually.",
      });
    }
    const currentStatus =
      normalizeText(
        order.payment
          ?.status ||
          "unpaid"
      ).toLowerCase();

    if (
      currentStatus ===
      nextStatus
    ) {
      return response
        .status(400)
        .json({
          success: false,

          message:
            `Payment is already marked as ${nextStatus}.`,
        });
    }

    const allowedStatuses =
      PAYMENT_TRANSITIONS[
        currentStatus
      ] || [];

    if (
      !allowedStatuses.includes(
        nextStatus
      )
    ) {
      return response
        .status(400)
        .json({
          success: false,

          message:
            `Payment status cannot move from ${currentStatus} to ${nextStatus}.`,
        });
    }

    if (
      nextStatus ===
        "refunded" &&
      !note
    ) {
      return response
        .status(400)
        .json({
          success: false,

          message:
            "A refund note is required.",
        });
    }

    const now =
      new Date();

    order.set(
      "payment.status",
      nextStatus
    );

    if (transactionId) {
      order.set(
        "payment.transactionId",
        transactionId
      );
    }

    if (
      nextStatus ===
      "paid"
    ) {
      order.set(
        "payment.paidAt",
        now
      );
    }

    if (
      [
        "unpaid",
        "pending",
        "failed",
      ].includes(
        nextStatus
      )
    ) {
      order.set(
        "payment.paidAt",
        null
      );
    }

    if (
      !Array.isArray(
        order.paymentHistory
      )
    ) {
      order.paymentHistory =
        [];
    }

    order.paymentHistory.push({
      status:
        nextStatus,

      note:
        note ||
        `Payment status changed from ${currentStatus} to ${nextStatus}.`,

      transactionId:
        transactionId ||
        order.payment
          ?.transactionId ||
        "",

      changedBy:
        request.user?._id ||
        null,

      changedAt:
        now,
    });

    await order.save();

    const updatedOrder =
      await Order.findOne({
        orderNumber,
      })
        .populate({
          path:
            "paymentHistory.changedBy",

          select:
            "name email role",
        })
        .lean();

    return response
      .status(200)
      .json({
        success: true,

        message:
          "Payment status updated successfully.",

        data: {
          order:
            updatedOrder,
        },
      });
  } catch (error) {
    console.error(
      "Payment update error:",
      {
        name:
          error?.name,

        message:
          error?.message,

        code:
          error?.code,

        errors:
          error?.errors,

        stack:
          error?.stack,
      }
    );

    const validationMessage =
      getValidationMessage(
        error
      );

    const statusCode =
      error?.name ===
        "ValidationError" ||
      error?.name ===
        "CastError"
        ? 400
        : 500;

    return response
      .status(statusCode)
      .json({
        success: false,

        message:
          validationMessage ||
          error.message ||
          "Payment status could not be updated.",
      });
  }
}

/*
 * POST
 * /api/admin/orders/:orderNumber/invoice
 */
export async function issueAdminInvoice(
  request,
  response
) {
  try {
    const orderNumber =
      normalizeText(
        request.params
          ?.orderNumber
      );

    if (!orderNumber) {
      return response
        .status(400)
        .json({
          success: false,

          message:
            "Order number is required.",
        });
    }

    const order =
      await Order.findOne({
        orderNumber,
      });

    if (!order) {
      return response
        .status(404)
        .json({
          success: false,

          message:
            "Order could not be found.",
        });
    }

    /*
     * Calling this endpoint repeatedly must
     * not generate multiple invoices.
     */
    if (
      order.invoice
        ?.invoiceNumber &&
      order.invoice
        ?.status ===
        "issued"
    ) {
      return response
        .status(200)
        .json({
          success: true,

          message:
            "Invoice was already issued.",

          data: {
            invoice:
              order.invoice,

            orderNumber:
              order.orderNumber,
          },
        });
    }

    const taxType =
      normalizeText(
        request.body?.taxType ||
          process.env
            .DEFAULT_TAX_TYPE ||
          "none"
      ).toLowerCase();

    if (
      !TAX_TYPES.includes(
        taxType
      )
    ) {
      return response
        .status(400)
        .json({
          success: false,

          message:
            "Invalid invoice tax type.",
        });
    }

    const taxRate =
      parseTaxRate(
        request.body
          ?.taxRate ??
          process.env
            .DEFAULT_TAX_RATE ??
          0
      );

    const seller =
      getSellerSnapshot();

    const buyer =
      getBuyerSnapshot(
        order
      );

    const orderTotals =
      order.totals || {};

    const tax =
      calculateInclusiveTax({
        subtotal:
          orderTotals.subtotal ||
          0,

        rate:
          taxRate,

        taxType,
      });

    if (
      typeof Order
        .generateInvoiceNumber !==
      "function"
    ) {
      return response
        .status(500)
        .json({
          success: false,

          message:
            "Invoice-number generator is missing from the Order model.",
        });
    }

    const invoiceNumber =
      Order.generateInvoiceNumber(
        order.orderNumber
      );

    order.set(
      "invoice",
      {
        invoiceNumber,

        status:
          "issued",

        issuedAt:
          new Date(),

        issuedBy:
          request.user?._id ||
          null,

        seller,
        buyer,
        tax,

        totals: {
          subtotal:
            Number(
              orderTotals.subtotal ||
                0
            ),

          shippingFee:
            Number(
              orderTotals.shippingFee ||
                0
            ),

          discountAmount:
            Number(
              orderTotals.discountAmount ||
                0
            ),

          grandTotal:
            Number(
              orderTotals.grandTotal ||
                0
            ),
        },

        notes:
          normalizeText(
            request.body?.notes
          ),
      }
    );

    await order.save();

    const updatedOrder =
      await Order.findOne({
        orderNumber,
      })
        .populate({
          path:
            "invoice.issuedBy",

          select:
            "name email role",
        })
        .lean();

    return response
      .status(201)
      .json({
        success: true,

        message:
          "Invoice issued successfully.",

        data: {
          invoice:
            updatedOrder.invoice,

          orderNumber:
            updatedOrder.orderNumber,
        },
      });
  } catch (error) {
    console.error(
      "Invoice issue error:",
      {
        name:
          error?.name,

        message:
          error?.message,

        code:
          error?.code,

        errors:
          error?.errors,

        stack:
          error?.stack,
      }
    );

    if (
      error?.code ===
      11000
    ) {
      return response
        .status(409)
        .json({
          success: false,

          message:
            "An invoice with this number already exists.",
        });
    }

    const validationMessage =
      getValidationMessage(
        error
      );

    const statusCode =
      error?.name ===
        "ValidationError" ||
      error?.name ===
        "CastError"
        ? 400
        : 500;

    return response
      .status(statusCode)
      .json({
        success: false,

        message:
          validationMessage ||
          error.message ||
          "Invoice could not be issued.",
      });
  }
}