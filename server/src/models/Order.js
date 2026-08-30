import crypto from "node:crypto";
import mongoose from "mongoose";

const {
  Schema,
  model,
} = mongoose;

const ORDER_STATUSES = [
  "placed",
  "confirmed",
  "processing",
  "shipped",
  "delivered",
  "cancelled",
  "returned",
];

const REFUND_STATUSES = [
  "initiating",
  "pending",
  "processed",
  "failed",
];

const REFUND_TYPES = [
  "full",
  "partial",
];

const PAYMENT_STATUSES = [
  "unpaid",
  "pending",
  "paid",
  "failed",
  "expired",
  "refunded",
];

const INVOICE_STATUSES = [
  "issued",
  "void",
];

const TAX_TYPES = [
  "none",
  "cgst_sgst",
  "igst",
];

const PAYMENT_GATEWAYS = [
  "none",
  "razorpay",
];

/*
 * Product snapshot stored permanently
 * inside an order.
 */
const orderItemSchema =
  new Schema(
    {
      product: {
        type:
          Schema.Types.ObjectId,

        ref:
          "Product",

        required:
          true,
      },

      variant: {
        type:
          Schema.Types.ObjectId,

        ref:
          "ProductVariant",

        required:
          true,
      },

      productName: {
        type:
          String,

        required:
          true,

        trim:
          true,
      },

      slug: {
        type:
          String,

        required:
          true,

        trim:
          true,
      },

      brand: {
        type:
          String,

        default:
          "ÉLÉGANCE",

        trim:
          true,
      },

      sku: {
        type:
          String,

        required:
          true,

        trim:
          true,
      },

      image: {
        type:
          String,

        default:
          "",

        trim:
          true,
      },

      color: {
        name: {
          type:
            String,

          default:
            "",

          trim:
            true,
        },

        slug: {
          type:
            String,

          default:
            "",

          trim:
            true,
        },

        hex: {
          type:
            String,

          default:
            "",

          trim:
            true,
        },
      },

      size: {
        type:
          String,

        required:
          true,

        trim:
          true,
      },

      unitPrice: {
        type:
          Number,

        required:
          true,

        min:
          0,
      },

      quantity: {
        type:
          Number,

        required:
          true,

        min:
          1,
      },

      lineTotal: {
        type:
          Number,

        required:
          true,

        min:
          0,
      },
    },
    {
      _id:
        false,
    }
  );

/*
 * Delivery address snapshot.
 */
const shippingAddressSchema =
  new Schema(
    {
      fullName: {
        type:
          String,

        required:
          true,

        trim:
          true,
      },

      email: {
        type:
          String,

        required:
          true,

        lowercase:
          true,

        trim:
          true,
      },

      phone: {
        type:
          String,

        required:
          true,

        trim:
          true,
      },

      addressLine1: {
        type:
          String,

        required:
          true,

        trim:
          true,
      },

      addressLine2: {
        type:
          String,

        default:
          "",

        trim:
          true,
      },

      city: {
        type:
          String,

        required:
          true,

        trim:
          true,
      },

      state: {
        type:
          String,

        required:
          true,

        trim:
          true,
      },

      postalCode: {
        type:
          String,

        required:
          true,

        trim:
          true,
      },

      country: {
        type:
          String,

        default:
          "India",

        trim:
          true,
      },
    },
    {
      _id:
        false,
    }
  );

/*
 * Order-status history.
 */
const statusHistorySchema =
  new Schema(
    {
      status: {
        type:
          String,

        enum:
          ORDER_STATUSES,

        required:
          true,
      },

      note: {
        type:
          String,

        trim:
          true,

        maxlength:
          500,

        default:
          "",
      },

      changedBy: {
        type:
          Schema.Types.ObjectId,

        ref:
          "User",

        default:
          null,
      },

      changedAt: {
        type:
          Date,

        default:
          Date.now,
      },
    },
    {
      _id:
        true,
    }
  );

/*
 * Shipping information.
 */
const fulfillmentSchema =
  new Schema(
    {
      courierName: {
        type:
          String,

        trim:
          true,

        default:
          "",
      },

      trackingNumber: {
        type:
          String,

        trim:
          true,

        default:
          "",
      },

      shippedAt: {
        type:
          Date,

        default:
          null,
      },

      deliveredAt: {
        type:
          Date,

        default:
          null,
      },
    },
    {
      _id:
        false,
    }
  );

/*
 * Cancellation information.
 */
const cancellationSchema =
  new Schema(
    {
      reason: {
        type:
          String,

        trim:
          true,

        maxlength:
          500,

        default:
          "",
      },

      cancelledAt: {
        type:
          Date,

        default:
          null,
      },

      cancelledBy: {
        type:
          Schema.Types.ObjectId,

        ref:
          "User",

        default:
          null,
      },

      stockRestored: {
        type:
          Boolean,

        default:
          false,
      },
    },
    {
      _id:
        false,
    }
  );

/*
 * Payment audit history.
 */
const paymentHistorySchema =
  new Schema(
    {
      status: {
        type:
          String,

        enum:
          PAYMENT_STATUSES,

        required:
          true,
      },

      note: {
        type:
          String,

        trim:
          true,

        maxlength:
          500,

        default:
          "",
      },

      transactionId: {
        type:
          String,

        trim:
          true,

        default:
          "",
      },

      changedBy: {
        type:
          Schema.Types.ObjectId,

        ref:
          "User",

        default:
          null,
      },

      changedAt: {
        type:
          Date,

        default:
          Date.now,
      },
    },
    {
      _id:
        true,
    }
  );

/*
 * Invoice snapshot.
 */
const invoiceSchema =
  new Schema(
    {
      invoiceNumber: {
        type:
          String,

        required:
          true,

        trim:
          true,
      },

      status: {
        type:
          String,

        enum:
          INVOICE_STATUSES,

        default:
          "issued",
      },

      issuedAt: {
        type:
          Date,

        default:
          Date.now,
      },

      issuedBy: {
        type:
          Schema.Types.ObjectId,

        ref:
          "User",

        default:
          null,
      },

      seller: {
        businessName: {
          type:
            String,

          required:
            true,

          trim:
            true,
        },

        email: {
          type:
            String,

          default:
            "",

          trim:
            true,

          lowercase:
            true,
        },

        phone: {
          type:
            String,

          default:
            "",

          trim:
            true,
        },

        gstin: {
          type:
            String,

          default:
            "",

          trim:
            true,

          uppercase:
            true,
        },

        addressLine1: {
          type:
            String,

          default:
            "",

          trim:
            true,
        },

        addressLine2: {
          type:
            String,

          default:
            "",

          trim:
            true,
        },

        city: {
          type:
            String,

          default:
            "",

          trim:
            true,
        },

        state: {
          type:
            String,

          default:
            "",

          trim:
            true,
        },

        postalCode: {
          type:
            String,

          default:
            "",

          trim:
            true,
        },

        country: {
          type:
            String,

          default:
            "India",

          trim:
            true,
        },
      },

      buyer: {
        fullName: {
          type:
            String,

          required:
            true,

          trim:
            true,
        },

        email: {
          type:
            String,

          default:
            "",

          trim:
            true,

          lowercase:
            true,
        },

        phone: {
          type:
            String,

          default:
            "",

          trim:
            true,
        },

        addressLine1: {
          type:
            String,

          default:
            "",

          trim:
            true,
        },

        addressLine2: {
          type:
            String,

          default:
            "",

          trim:
            true,
        },

        city: {
          type:
            String,

          default:
            "",

          trim:
            true,
        },

        state: {
          type:
            String,

          default:
            "",

          trim:
            true,
        },

        postalCode: {
          type:
            String,

          default:
            "",

          trim:
            true,
        },

        country: {
          type:
            String,

          default:
            "India",

          trim:
            true,
        },
      },

      tax: {
        type: {
          type:
            String,

          enum:
            TAX_TYPES,

          default:
            "none",
        },

        includedInPrice: {
          type:
            Boolean,

          default:
            true,
        },

        rate: {
          type:
            Number,

          min:
            0,

          max:
            100,

          default:
            0,
        },

        taxableAmount: {
          type:
            Number,

          min:
            0,

          default:
            0,
        },

        taxAmount: {
          type:
            Number,

          min:
            0,

          default:
            0,
        },

        cgstAmount: {
          type:
            Number,

          min:
            0,

          default:
            0,
        },

        sgstAmount: {
          type:
            Number,

          min:
            0,

          default:
            0,
        },

        igstAmount: {
          type:
            Number,

          min:
            0,

          default:
            0,
        },
      },

      totals: {
        subtotal: {
          type:
            Number,

          required:
            true,

          min:
            0,
        },

        shippingFee: {
          type:
            Number,

          required:
            true,

          min:
            0,
        },

        discountAmount: {
          type:
            Number,

          default:
            0,

          min:
            0,
        },

        grandTotal: {
          type:
            Number,

          required:
            true,

          min:
            0,
        },
      },

      notes: {
        type:
          String,

        trim:
          true,

        maxlength:
          1000,

        default:
          "",
      },
    },
    {
      _id:
        false,
    }
  );

/*
 * Razorpay refund record.
 */
const refundSchema =
  new Schema(
    {
      type: {
        type:
          String,

        enum:
          REFUND_TYPES,

        default:
          "full",
      },

      /*
       * Required by the admin refund
       * controller for safe retry logic.
       */
      idempotencyKey: {
        type:
          String,

        trim:
          true,

        default:
          "",
      },

      refundId: {
        type:
          String,

        trim:
          true,

        default:
          "",
      },

      paymentId: {
        type:
          String,

        required:
          true,

        trim:
          true,
      },

      amount: {
        type:
          Number,

        required:
          true,

        min:
          0,
      },

      amountPaise: {
        type:
          Number,

        required:
          true,

        min:
          1,
      },

      currency: {
        type:
          String,

        default:
          "INR",

        uppercase:
          true,

        trim:
          true,
      },

      status: {
        type:
          String,

        enum:
          REFUND_STATUSES,

        default:
          "initiating",
      },

      reason: {
        type:
          String,

        required:
          true,

        trim:
          true,

        maxlength:
          500,
      },

      receipt: {
        type:
          String,

        trim:
          true,

        default:
          "",
      },

      speedRequested: {
        type:
          String,

        trim:
          true,

        default:
          "normal",
      },

      speedProcessed: {
        type:
          String,

        trim:
          true,

        default:
          "",
      },

      arn: {
        type:
          String,

        trim:
          true,

        default:
          "",
      },

      rrn: {
        type:
          String,

        trim:
          true,

        default:
          "",
      },

      utr: {
        type:
          String,

        trim:
          true,

        default:
          "",
      },

      initiatedBy: {
        type:
          Schema.Types.ObjectId,

        ref:
          "User",

        default:
          null,
      },

      requestedAt: {
        type:
          Date,

        default:
          Date.now,
      },

      gatewayCreatedAt: {
        type:
          Date,

        default:
          null,
      },

      processedAt: {
        type:
          Date,

        default:
          null,
      },

      failedAt: {
        type:
          Date,

        default:
          null,
      },

      failureCode: {
        type:
          String,

        trim:
          true,

        default:
          "",
      },

      failureDescription: {
        type:
          String,

        trim:
          true,

        maxlength:
          1000,

        default:
          "",
      },
    },
    {
      _id:
        true,
    }
  );

const orderSchema =
  new Schema(
    {
      orderNumber: {
        type:
          String,

        required:
          true,

        unique:
          true,

        trim:
          true,
      },

      trackingToken: {
        type:
          String,

        required:
          true,

        select:
          false,
      },

      customer: {
        user: {
          type:
            Schema.Types.ObjectId,

          ref:
            "User",

          default:
            null,
        },

        isGuest: {
          type:
            Boolean,

          default:
            true,
        },
      },

      orderItems: {
        type: [
          orderItemSchema,
        ],

        required:
          true,

        validate: {
          validator(
            items
          ) {
            return (
              Array.isArray(
                items
              ) &&
              items.length >
                0
            );
          },

          message:
            "An order must contain at least one product.",
        },
      },

      shippingAddress: {
        type:
          shippingAddressSchema,

        required:
          true,
      },

      payment: {
        method: {
          type:
            String,

          enum: [
            "cod",
            "razorpay",
          ],

          default:
            "cod",
        },

        status: {
          type:
            String,

          enum:
            PAYMENT_STATUSES,

          default:
            "unpaid",
        },

        paidAt: {
          type:
            Date,

          default:
            null,
        },

        transactionId: {
          type:
            String,

          default:
            "",

          trim:
            true,
        },

        gateway: {
          type:
            String,

          enum:
            PAYMENT_GATEWAYS,

          default:
            "none",
        },

        razorpayOrderId: {
          type:
            String,

          trim:
            true,

          default:
            "",
        },

        razorpayPaymentId: {
          type:
            String,

          trim:
            true,

          default:
            "",
        },

        razorpaySignature: {
          type:
            String,

          trim:
            true,

          default:
            "",

          select:
            false,
        },

        gatewayStatus: {
          type:
            String,

          trim:
            true,

          default:
            "",
        },

        failureCode: {
          type:
            String,

          trim:
            true,

          default:
            "",
        },

        failureDescription: {
          type:
            String,

          trim:
            true,

          default:
            "",
        },

        verifiedAt: {
          type:
            Date,

          default:
            null,
        },

        expiresAt: {
          type:
            Date,

          default:
            null,
        },

        expiredAt: {
          type:
            Date,

          default:
            null,
        },

        stockRestoredAt: {
          type:
            Date,

          default:
            null,
        },

        stockRestoreReason: {
          type:
            String,

          trim:
            true,

          default:
            "",
        },

        lastReconciledAt: {
          type:
            Date,

          default:
            null,
        },

        requiresReview: {
          type:
            Boolean,

          default:
            false,
        },

        reviewReason: {
          type:
            String,

          trim:
            true,

          default:
            "",
        },

        refundStatus: {
          type:
            String,

          enum: [
            "none",
            "full",
            "pending",
            "partial",
            "failed",
          ],

          default:
            "none",
        },

        refundedAmount: {
          type:
            Number,

          min:
            0,

          default:
            0,
        },

        refundedAt: {
          type:
            Date,

          default:
            null,
        },
      },

      paymentHistory: {
        type: [
          paymentHistorySchema,
        ],

        default:
          [],
      },

      refunds: {
        type: [
          refundSchema,
        ],

        default:
          [],
      },

      totals: {
        subtotal: {
          type:
            Number,

          required:
            true,

          min:
            0,
        },

        shippingFee: {
          type:
            Number,

          required:
            true,

          min:
            0,
        },

        discountAmount: {
          type:
            Number,

          default:
            0,

          min:
            0,
        },

        grandTotal: {
          type:
            Number,

          required:
            true,

          min:
            0,
        },
      },

      orderStatus: {
        type:
          String,

        enum:
          ORDER_STATUSES,

        default:
          "placed",

        index:
          true,
      },

      statusHistory: {
        type: [
          statusHistorySchema,
        ],

        default:
          [],
      },

      fulfillment: {
        type:
          fulfillmentSchema,

        default:
          () => ({}),
      },

      cancellation: {
        type:
          cancellationSchema,

        default:
          () => ({}),
      },

      invoice: {
        type:
          invoiceSchema,

        default:
          null,
      },

      customerNote: {
        type:
          String,

        default:
          "",

        trim:
          true,

        maxlength:
          500,
      },

      placedAt: {
        type:
          Date,

        default:
          Date.now,
      },

      cancelledAt: {
        type:
          Date,

        default:
          null,
      },

      deliveredAt: {
        type:
          Date,

        default:
          null,
      },
    },
    {
      timestamps:
        true,

      toJSON: {
        virtuals:
          true,
      },

      toObject: {
        virtuals:
          true,
      },
    }
  );

orderSchema.pre(
  "validate",
  function prepareOrder() {
    if (
      this.customer
    ) {
      this.customer
        .isGuest =
        !this.customer
          .user;
    }

    if (
      this.isNew &&
      (
        !Array.isArray(
          this
            .statusHistory
        ) ||
        this.statusHistory
          .length === 0
      )
    ) {
      this.statusHistory
        .push({
          status:
            this
              .orderStatus ||
            "placed",

          note:
            "Order placed successfully.",

          changedBy:
            this.customer
              ?.user ||
            null,

          changedAt:
            this
              .placedAt ||
            new Date(),
        });
    }
  }
);

orderSchema.index({
  "customer.user":
    1,

  createdAt:
    -1,
});

orderSchema.index({
  "shippingAddress.email":
    1,

  createdAt:
    -1,
});

orderSchema.index({
  orderStatus:
    1,

  createdAt:
    -1,
});

orderSchema.index({
  "payment.status":
    1,

  createdAt:
    -1,
});

orderSchema.index({
  trackingToken:
    1,
});

orderSchema.index(
  {
    "invoice.invoiceNumber":
      1,
  },
  {
    unique:
      true,

    sparse:
      true,
  }
);

orderSchema.index({
  "payment.method":
    1,

  "payment.status":
    1,

  "payment.expiresAt":
    1,

  "payment.stockRestoredAt":
    1,
});

orderSchema.index({
  "refunds.refundId":
    1,
});

orderSchema.index({
  "refunds.idempotencyKey":
    1,
});

orderSchema.statics
  .generateOrderNumber =
  function generateOrderNumber() {
    const timestamp =
      Date.now()
        .toString()
        .slice(
          -9
        );

    const randomPart =
      crypto
        .randomBytes(
          2
        )
        .toString(
          "hex"
        )
        .toUpperCase();

    return `ELG-${timestamp}-${randomPart}`;
  };

orderSchema.statics
  .generateTrackingToken =
  function generateTrackingToken() {
    return crypto
      .randomBytes(
        24
      )
      .toString(
        "hex"
      );
  };

orderSchema.statics
  .generateInvoiceNumber =
  function generateInvoiceNumber(
    orderNumber
  ) {
    const currentDate =
      new Date();

    const year =
      currentDate
        .getFullYear();

    const month =
      String(
        currentDate
          .getMonth() +
          1
      ).padStart(
        2,
        "0"
      );

    const cleanOrderNumber =
      String(
        orderNumber ||
        ""
      )
        .replace(
          /[^a-zA-Z0-9]/g,
          ""
        )
        .toUpperCase()
        .slice(
          -12
        );

    const randomPart =
      crypto
        .randomBytes(
          2
        )
        .toString(
          "hex"
        )
        .toUpperCase();

    return `INV-${year}${month}-${cleanOrderNumber}-${randomPart}`;
  };

const Order =
  mongoose.models
    .Order ||
  model(
    "Order",
    orderSchema
  );

export default Order;