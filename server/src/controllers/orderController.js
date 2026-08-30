import mongoose from "mongoose";

import Order from "../models/Order.js";
import ProductVariant from "../models/ProductVariant.js";
import {
  createFullRazorpayRefund,
} from "./adminRefundController.js";

import "../models/Product.js";

const FREE_SHIPPING_THRESHOLD =
  4999;

const STANDARD_SHIPPING_FEE =
  299;

const CUSTOMER_CANCELLABLE_STATUSES =
  new Set([
    "placed",
    "confirmed",
    "processing",
  ]);

function getPaymentReservationMinutes() {
  const configuredValue =
    Number.parseInt(
      process.env
        .RAZORPAY_PAYMENT_RESERVATION_MINUTES,
      10
    );

  if (
    Number.isInteger(
      configuredValue
    ) &&
    configuredValue >= 5
  ) {
    return configuredValue;
  }

  return 30;
}

function createHttpError(
  message,
  statusCode = 400
) {
  const error =
    new Error(message);

  error.statusCode =
    statusCode;

  return error;
}

function normalizeText(
  value
) {
  return typeof value ===
    "string"
    ? value.trim()
    : "";
}

function normalizeObjectId(
  value
) {
  if (
    value &&
    typeof value ===
      "object"
  ) {
    if (value._id) {
      return String(
        value._id
      ).trim();
    }

    return "";
  }

  return String(
    value || ""
  ).trim();
}

function isValidEmail(
  email
) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(
    email
  );
}

function isValidPhone(
  phone
) {
  const digits =
    String(
      phone || ""
    ).replace(
      /\D/g,
      ""
    );

  return (
    digits.length >= 10 &&
    digits.length <= 15
  );
}

function validateShippingAddress(
  address = {}
) {
  const normalizedAddress = {
    fullName:
      normalizeText(
        address.fullName
      ),

    email:
      normalizeText(
        address.email
      ).toLowerCase(),

    phone:
      normalizeText(
        address.phone
      ),

    addressLine1:
      normalizeText(
        address.addressLine1 ||
          address.address
      ),

    addressLine2:
      normalizeText(
        address.addressLine2
      ),

    city:
      normalizeText(
        address.city
      ),

    state:
      normalizeText(
        address.state
      ),

    postalCode:
      normalizeText(
        address.postalCode ||
          address.pincode
      ),

    country:
      normalizeText(
        address.country
      ) || "India",
  };

  const requiredFields = [
    "fullName",
    "email",
    "phone",
    "addressLine1",
    "city",
    "state",
    "postalCode",
  ];

  const missingField =
    requiredFields.find(
      (field) =>
        !normalizedAddress[
          field
        ]
    );

  if (missingField) {
    throw createHttpError(
      `Shipping field "${missingField}" is required.`,
      400
    );
  }

  if (
    !isValidEmail(
      normalizedAddress.email
    )
  ) {
    throw createHttpError(
      "Please provide a valid email address.",
      400
    );
  }

  if (
    !isValidPhone(
      normalizedAddress.phone
    )
  ) {
    throw createHttpError(
      "Please provide a valid phone number.",
      400
    );
  }

  if (
    normalizedAddress
      .country
      .toLowerCase() ===
      "india" &&
    !/^\d{6}$/.test(
      normalizedAddress
        .postalCode
    )
  ) {
    throw createHttpError(
      "Indian postal code must contain exactly 6 digits.",
      400
    );
  }

  return normalizedAddress;
}

function getAvailableStock(
  variant
) {
  return Math.max(
    Number(
      variant.stock ||
        0
    ) -
      Number(
        variant
          .reservedStock ||
          0
      ),
    0
  );
}

function getProductImage(
  product,
  variant
) {
  const variantImage =
    variant.images?.find(
      (image) =>
        image?.url
    )?.url || "";

  if (variantImage) {
    return variantImage;
  }

  const primaryImage =
    product.media?.find(
      (media) =>
        media?.type ===
          "image" &&
        media?.isPrimary &&
        media?.url
    )?.url || "";

  if (primaryImage) {
    return primaryImage;
  }

  return (
    product.media?.find(
      (media) =>
        media?.type ===
          "image" &&
        media?.url
    )?.url || ""
  );
}

function getProductBrand(
  product
) {
  const brand =
    product?.brand;

  if (
    typeof brand ===
    "string"
  ) {
    return (
      brand.trim() ||
      "ÉLÉGANCE"
    );
  }

  if (
    brand &&
    typeof brand ===
      "object"
  ) {
    return (
      normalizeText(
        brand.name
      ) ||
      "ÉLÉGANCE"
    );
  }

  return "ÉLÉGANCE";
}

function serializeOrder(
  order
) {
  return {
    _id:
      order._id,

    orderNumber:
      order.orderNumber,

    orderItems:
      order.orderItems,

    shippingAddress:
      order.shippingAddress,

    payment:
      order.payment,

    totals:
      order.totals,

    orderStatus:
      order.orderStatus,

    statusHistory:
      order.statusHistory,

    fulfillment:
      order.fulfillment,

    cancellation:
      order.cancellation,

    customerNote:
      order.customerNote,

    placedAt:
      order.placedAt,

    cancelledAt:
      order.cancelledAt,

    deliveredAt:
      order.deliveredAt,

    createdAt:
      order.createdAt,

    updatedAt:
      order.updatedAt,
  };
}

function getErrorStatusCode(
  error
) {
  if (
    Number.isInteger(
      error?.statusCode
    ) &&
    error.statusCode >= 400 &&
    error.statusCode <= 599
  ) {
    return error.statusCode;
  }

  if (
    error?.name ===
      "ValidationError" ||
    error?.name ===
      "CastError"
  ) {
    return 400;
  }

  if (
    error?.code ===
    11000
  ) {
    return 409;
  }

  return 500;
}

/*
 * POST /api/orders
 *
 * Supports guest and logged-in checkout.
 */
export async function createOrder(
  request,
  response
) {
  let session =
    null;

  try {
    const body =
      request.body || {};

    /*
     * Supports both:
     * body.items
     * body.orderItems
     */
    const items =
      Array.isArray(
        body.items
      )
        ? body.items
        : body.orderItems;

    const shippingAddress =
      body.shippingAddress;

    const paymentMethod =
      normalizeText(
        body.paymentMethod ||
          "cod"
      ).toLowerCase();

    const customerNote =
      body.customerNote ||
      "";

    if (
      !Array.isArray(
        items
      ) ||
      items.length ===
        0
    ) {
      return response
        .status(400)
        .json({
          success:
            false,

          message:
            "Your shopping bag does not contain any products.",
        });
    }

    const supportedPaymentMethods =
      [
        "cod",
        "razorpay",
      ];

    if (
      !supportedPaymentMethods.includes(
        paymentMethod
      )
    ) {
      return response
        .status(400)
        .json({
          success:
            false,

          message:
            'Payment method must be either "cod" or "razorpay".',
        });
    }

    const isRazorpayPayment =
      paymentMethod ===
      "razorpay";

    const normalizedAddress =
      validateShippingAddress(
        shippingAddress
      );

    session =
      await mongoose.startSession();

    let createdOrder =
      null;

    let trackingToken =
      "";

    await session.withTransaction(
      async () => {
        const orderItems =
          [];

        let subtotal =
          0;

        for (
          const requestedItem of
          items
        ) {
          const quantity =
            Number.parseInt(
              requestedItem
                ?.quantity,
              10
            );

          if (
            !Number.isInteger(
              quantity
            ) ||
            quantity < 1
          ) {
            throw createHttpError(
              "Every order item must have a valid quantity.",
              400
            );
          }

          /*
           * Supports:
           * productId
           * product
           * product._id
           */
          const receivedProductId =
            normalizeObjectId(
              requestedItem
                ?.productId ??
                requestedItem
                  ?.product
            );

          /*
           * Supports:
           * variantId
           * variant
           * variant._id
           */
          const receivedVariantId =
            normalizeObjectId(
              requestedItem
                ?.variantId ??
                requestedItem
                  ?.variant
            );

          if (
            !mongoose.isValidObjectId(
              receivedProductId
            )
          ) {
            throw createHttpError(
              `Invalid product ID received: ${
                receivedProductId ||
                "missing"
              }.`,
              400
            );
          }

          if (
            !mongoose.isValidObjectId(
              receivedVariantId
            )
          ) {
            throw createHttpError(
              `Invalid variant ID received: ${
                receivedVariantId ||
                "missing"
              }.`,
              400
            );
          }

          /*
           * Load selected variant and product.
           */
          const variant =
            await ProductVariant
              .findById(
                receivedVariantId
              )
              .populate({
                path:
                  "product",

                select:
                  "name slug brand media status",
              })
              .session(
                session
              );

          const actualProductId =
            variant
              ?.product
              ?._id
              ? String(
                  variant
                    .product
                    ._id
                )
              : "";

          console.log(
            "Checkout variant diagnostic:",
            {
              receivedProductId,
              receivedVariantId,

              variantExists:
                Boolean(
                  variant
                ),

              actualProductId:
                actualProductId ||
                null,

              productMatches:
                Boolean(
                  actualProductId
                ) &&
                actualProductId ===
                  receivedProductId,

              active:
                variant?.active,

              sku:
                variant?.sku,
            }
          );

          if (!variant) {
            throw createHttpError(
              `Variant ID "${receivedVariantId}" does not exist. Remove this product from the cart and add it again.`,
              404
            );
          }

          if (
            !variant.product
          ) {
            throw createHttpError(
              "The product connected to the selected variant no longer exists.",
              404
            );
          }

          if (
            actualProductId !==
            receivedProductId
          ) {
            throw createHttpError(
              `The selected variant belongs to a different product. Received product "${receivedProductId}", but the variant belongs to "${actualProductId}".`,
              400
            );
          }

          /*
           * Older variants might not
           * contain active.
           *
           * Only explicit false is rejected.
           */
          if (
            variant.active ===
            false
          ) {
            throw createHttpError(
              `Variant "${variant.sku}" is inactive.`,
              409
            );
          }

          if (
            variant
              .product
              .status !==
            "published"
          ) {
            throw createHttpError(
              `${variant.product.name} is currently unavailable.`,
              409
            );
          }

          const availableStock =
            getAvailableStock(
              variant
            );

          if (
            availableStock <
            quantity
          ) {
            throw createHttpError(
              `Only ${availableStock} unit(s) of ${variant.product.name}, size ${variant.size}, are available.`,
              409
            );
          }

          /*
           * Atomically subtract stock only
           * if enough stock remains.
           */
          const updatedVariant =
            await ProductVariant
              .findOneAndUpdate(
                {
                  _id:
                    variant._id,

                  product:
                    receivedProductId,

                  $or: [
                    {
                      active:
                        true,
                    },
                    {
                      active: {
                        $exists:
                          false,
                      },
                    },
                  ],

                  $expr: {
                    $gte: [
                      {
                        $subtract: [
                          {
                            $ifNull: [
                              "$stock",
                              0,
                            ],
                          },
                          {
                            $ifNull: [
                              "$reservedStock",
                              0,
                            ],
                          },
                        ],
                      },

                      quantity,
                    ],
                  },
                },
                {
                  $inc: {
                    stock:
                      -quantity,
                  },
                },
                {
                  returnDocument:
                    "after",

                  session,
                }
              );

          if (
            !updatedVariant
          ) {
            throw createHttpError(
              `${variant.product.name} stock or availability changed while placing the order. Please try again.`,
              409
            );
          }

          const unitPrice =
            Number(
              variant.price ||
                0
            );

          const lineTotal =
            unitPrice *
            quantity;

          subtotal +=
            lineTotal;

          orderItems.push({
            product:
              variant
                .product
                ._id,

            variant:
              variant._id,

            productName:
              variant
                .product
                .name,

            slug:
              variant
                .product
                .slug,

            brand:
              getProductBrand(
                variant.product
              ),

            sku:
              variant.sku,

            image:
              getProductImage(
                variant.product,
                variant
              ),

            color: {
              name:
                variant
                  .color
                  ?.name ||
                "",

              slug:
                variant
                  .color
                  ?.slug ||
                "",

              hex:
                variant
                  .color
                  ?.hex ||
                "",
            },

            size:
              variant.size,

            unitPrice,
            quantity,
            lineTotal,
          });
        }

        const shippingFee =
          subtotal >=
          FREE_SHIPPING_THRESHOLD
            ? 0
            : STANDARD_SHIPPING_FEE;

        const discountAmount =
          0;

        const grandTotal =
          subtotal +
          shippingFee -
          discountAmount;

        trackingToken =
          Order.generateTrackingToken();

        const orderNumber =
          Order.generateOrderNumber();

        const now =
          new Date();

        const paymentExpiresAt =
          isRazorpayPayment
            ? new Date(
                now.getTime() +
                  getPaymentReservationMinutes() *
                    60 *
                    1000
              )
            : null;

        /*
         * Order.create() receives an array,
         * so it returns an array.
         */
        const orders =
          await Order.create(
            [
              {
                orderNumber,
                trackingToken,

                customer: {
                  user:
                    request.user
                      ?._id ||
                    null,

                  isGuest:
                    !request.user,
                },

                orderItems,

                shippingAddress:
                  normalizedAddress,

                payment: {
                  method:
                    paymentMethod,

                  status:
                    isRazorpayPayment
                      ? "pending"
                      : "unpaid",

                  paidAt:
                    null,

                  transactionId:
                    "",

                  gateway:
                    isRazorpayPayment
                      ? "razorpay"
                      : "none",

                  razorpayOrderId:
                    "",

                  razorpayPaymentId:
                    "",

                  razorpaySignature:
                    "",

                  gatewayStatus:
                    isRazorpayPayment
                      ? "awaiting_gateway_order"
                      : "",

                  failureCode:
                    "",

                  failureDescription:
                    "",

                  verifiedAt:
                    null,

                  expiresAt:
                    paymentExpiresAt,
                },

                totals: {
                  subtotal,
                  shippingFee,
                  discountAmount,
                  grandTotal,
                },

                customerNote:
                  normalizeText(
                    customerNote
                  ),

                orderStatus:
                  "placed",

                statusHistory: [
                  {
                    status:
                      "placed",

                    note:
                      "Order placed successfully.",

                    changedBy:
                      request.user
                        ?._id ||
                      null,

                    changedAt:
                      now,
                  },
                ],

                fulfillment: {
                  courierName:
                    "",

                  trackingNumber:
                    "",

                  shippedAt:
                    null,

                  deliveredAt:
                    null,
                },

                cancellation: {
                  reason:
                    "",

                  cancelledAt:
                    null,

                  cancelledBy:
                    null,

                  stockRestored:
                    false,
                },

                placedAt:
                  now,

                cancelledAt:
                  null,

                deliveredAt:
                  null,
              },
            ],
            {
              session,
            }
          );

        createdOrder =
          orders[0];

        if (
          !createdOrder
        ) {
          throw createHttpError(
            "The order was not created.",
            500
          );
        }
      }
    );

    if (
      !createdOrder
    ) {
      throw createHttpError(
        "The order transaction completed without creating an order.",
        500
      );
    }

    const order =
      createdOrder;

    return response
      .status(201)
      .json({
        success:
          true,

        message:
          "Order placed successfully.",

        data: {
          order:
            serializeOrder(
              order
            ),

          trackingToken,
        },
      });
  } catch (error) {
    console.error(
      "Create order error:",
      {
        name:
          error?.name,

        message:
          error?.message,

        statusCode:
          error?.statusCode,

        code:
          error?.code,

        stack:
          process.env
              .NODE_ENV ===
            "development"
              ? error?.stack
              : undefined,
      }
    );

    const statusCode =
      getErrorStatusCode(
        error
      );

    return response
      .status(
        statusCode
      )
      .json({
        success:
          false,

        message:
          error?.message ||
          "The order could not be created.",
      });
  } finally {
    if (session) {
      try {
        await session
          .endSession();
      } catch (
        sessionError
      ) {
        console.error(
          "Order session cleanup failed:",
          sessionError
            ?.message
        );
      }
    }
  }
}

/*
 * GET /api/orders/track/:orderNumber?token=...
 *
 * Public guest tracking endpoint.
 */
export async function trackOrder(
  request,
  response
) {
  try {
    const orderNumber =
      normalizeText(
        request.params
          .orderNumber
      );

    const trackingToken =
      normalizeText(
        request.query
          .token
      );

    if (
      !orderNumber ||
      !trackingToken
    ) {
      return response
        .status(400)
        .json({
          success:
            false,

          message:
            "Order number and tracking token are required.",
        });
    }

    const order =
      await Order.findOne({
        orderNumber,
        trackingToken,
      })
        .select(
          "+trackingToken"
        )
        .populate({
          path:
            "statusHistory.changedBy",

          select:
            "name email role",
        });

    if (!order) {
      return response
        .status(404)
        .json({
          success:
            false,

          message:
            "Order could not be found or the tracking link is invalid.",
        });
    }

    return response
      .status(200)
      .json({
        success:
          true,

        data:
          serializeOrder(
            order
          ),
      });
  } catch (error) {
    console.error(
      "Track order error:",
      error
    );

    return response
      .status(500)
      .json({
        success:
          false,

        message:
          "Order information could not be loaded.",
      });
  }
}

/*
 * GET /api/orders/my-orders
 *
 * Logged-in customer's order history.
 */
export async function listMyOrders(
  request,
  response
) {
  try {
    const userId =
      request.user?._id;

    console.log(
      "My orders request:",
      {
        authenticated:
          Boolean(
            request.user
          ),

        userId:
          userId
            ? String(
                userId
              )
            : null,

        email:
          request.user
            ?.email ||
          null,
      }
    );

    if (!userId) {
      return response
        .status(401)
        .json({
          success:
            false,

          message:
            "Please sign in to view your orders.",
        });
    }

    const requestedPage =
      Number.parseInt(
        request.query.page,
        10
      );

    const requestedLimit =
      Number.parseInt(
        request.query.limit,
        10
      );

    const page =
      Number.isInteger(
        requestedPage
      ) &&
      requestedPage > 0
        ? requestedPage
        : 1;

    const limit =
      Number.isInteger(
        requestedLimit
      ) &&
      requestedLimit > 0
        ? Math.min(
            requestedLimit,
            50
          )
        : 8;

    const skip =
      (page - 1) *
      limit;

    const orderQuery = {
      "customer.user":
        userId,
    };

    const [
      orders,
      totalOrders,
    ] =
      await Promise.all([
        Order.find(
          orderQuery
        )
          .sort({
            createdAt:
              -1,
          })
          .skip(
            skip
          )
          .limit(
            limit
          )
          .lean(),

        Order.countDocuments(
          orderQuery
        ),
      ]);

    const totalPages =
      Math.max(
        Math.ceil(
          totalOrders /
            limit
        ),
        1
      );

    console.log(
      "My orders loaded:",
      {
        userId:
          String(
            userId
          ),

        returnedOrders:
          orders.length,

        totalOrders,
        page,
        totalPages,
      }
    );

    return response
      .status(200)
      .json({
        success:
          true,

        data: {
          orders,

          pagination: {
            page,
            limit,
            totalOrders,
            totalPages,

            hasPreviousPage:
              page >
              1,

            hasNextPage:
              page <
              totalPages,
          },
        },
      });
  } catch (error) {
    console.error(
      "List my orders error:",
      {
        name:
          error?.name,

        message:
          error?.message,

        code:
          error?.code,

        stack:
          error?.stack,
      }
    );

    return response
      .status(500)
      .json({
        success:
          false,

        message:
          process.env
              .NODE_ENV ===
            "development"
              ? error.message
              : "Your orders could not be loaded.",
      });
  }
}

/*
 * PATCH /api/orders/my-orders/:orderNumber/cancel
 *
 * Logged-in customer cancellation.
 *
 * Rules:
 * - Only the owning customer can cancel.
 * - Only placed / confirmed / processing orders are eligible.
 * - Stock is restored exactly once.
 * - Unpaid Razorpay reservations are terminated locally.
 * - Paid Razorpay orders are cancelled first so fulfillment stops,
 *   then the shared idempotent refund engine is invoked.
 * - A repeated request never restores stock or creates a duplicate refund.
 */
export async function cancelMyOrder(
  request,
  response
) {
  let session =
    null;

  try {
    const userId =
      request.user?._id;

    const orderNumber =
      normalizeText(
        request.params
          ?.orderNumber
      );

    const reason =
      normalizeText(
        request.body
          ?.reason
      );

    if (!userId) {
      throw createHttpError(
        "Please sign in to cancel an order.",
        401
      );
    }

    if (!orderNumber) {
      throw createHttpError(
        "Order number is required.",
        400
      );
    }

    if (
      reason.length <
      5
    ) {
      throw createHttpError(
        "Please provide a clear cancellation reason of at least 5 characters.",
        400
      );
    }

    if (
      reason.length >
      500
    ) {
      throw createHttpError(
        "Cancellation reason cannot exceed 500 characters.",
        400
      );
    }

    session =
      await mongoose.startSession();

    let cancelledOrderId =
      null;

    let alreadyCancelled =
      false;

    let shouldEnsureRazorpayRefund =
      false;

    /*
     * -----------------------------------------------------
     * ATOMIC CANCELLATION + STOCK RESTORATION
     * -----------------------------------------------------
     *
     * No Razorpay network request runs inside this
     * MongoDB transaction.
     */
    await session.withTransaction(
      async () => {
        const order =
          await Order.findOne({
            orderNumber,

            "customer.user":
              userId,
          }).session(
            session
          );

        if (!order) {
          throw createHttpError(
            "This order could not be found or does not belong to your account.",
            404
          );
        }

        const paymentMethod =
          normalizeText(
            order.payment
              ?.method
          ).toLowerCase();

        const paymentStatus =
          normalizeText(
            order.payment
              ?.status
          ).toLowerCase();

        /*
         * Captured Razorpay payment requires refund.
         *
         * refunded is intentionally included so a repeated
         * cancellation request can safely reuse the already
         * completed refund.
         */
        const needsRazorpayRefund =
          paymentMethod ===
            "razorpay" &&
          [
            "paid",
            "refunded",
          ].includes(
            paymentStatus
          );

        /*
         * Idempotent retry.
         *
         * Never restore stock twice.
         */
        if (
          order.orderStatus ===
          "cancelled"
        ) {
          alreadyCancelled =
            true;

          cancelledOrderId =
            order._id;

          shouldEnsureRazorpayRefund =
            needsRazorpayRefund;

          return;
        }

        if (
          !CUSTOMER_CANCELLABLE_STATUSES.has(
            order.orderStatus
          )
        ) {
          throw createHttpError(
            `This order can no longer be cancelled because its current status is "${order.orderStatus}".`,
            409
          );
        }

        const now =
          new Date();

        if (
          !order.cancellation
        ) {
          order.cancellation =
            {};
        }

        /*
         * Payment-expiry logic may already
         * have restored stock.
         */
        const stockAlreadyRestored =
          Boolean(
            order
              .cancellation
              ?.stockRestored
          ) ||
          Boolean(
            order
              .payment
              ?.stockRestoredAt
          );

        if (
          !stockAlreadyRestored
        ) {
          for (
            const item of
            order.orderItems ||
            []
          ) {
            const quantity =
              Number.parseInt(
                item
                  ?.quantity,
                10
              );

            const variantId =
              normalizeObjectId(
                item
                  ?.variant
              );

            if (
              !Number.isInteger(
                quantity
              ) ||
              quantity < 1 ||
              !mongoose.isValidObjectId(
                variantId
              )
            ) {
              throw createHttpError(
                "This order contains invalid inventory information and cannot be cancelled automatically.",
                409
              );
            }

            const stockResult =
              await ProductVariant
                .updateOne(
                  {
                    _id:
                      variantId,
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
              stockResult
                .matchedCount !==
              1
            ) {
              throw createHttpError(
                `Stock could not be restored for order item "${item?.sku || variantId}". Cancellation was not completed.`,
                409
              );
            }
          }
        }

        /*
         * Stock has now either:
         *
         * 1. been restored here, or
         * 2. was already restored by expiry handling.
         */
        order.cancellation
          .stockRestored =
          true;

        order.cancellation
          .reason =
          reason;

        order.cancellation
          .cancelledAt =
          now;

        order.cancellation
          .cancelledBy =
          userId;

        order.orderStatus =
          "cancelled";

        order.cancelledAt =
          now;

        /*
         * Razorpay order whose payment never
         * successfully completed.
         *
         * Do NOT touch a paid/refunded payment here.
         */
        if (
          paymentMethod ===
            "razorpay" &&
          [
            "unpaid",
            "pending",
            "failed",
            "expired",
          ].includes(
            paymentStatus
          )
        ) {
          order.payment.status =
            "expired";

          order.payment.expiredAt =
            order.payment
              ?.expiredAt ||
            now;

          order.payment.gatewayStatus =
            "cancelled_by_customer";
        }

        /*
         * Prevent duplicate cancellation history
         * during a transaction retry.
         */
        const alreadyHasCancellationHistory =
          (
            order.statusHistory ||
            []
          ).some(
            (
              entry
            ) =>
              normalizeText(
                entry?.status
              ).toLowerCase() ===
              "cancelled"
          );

        if (
          !alreadyHasCancellationHistory
        ) {
          order.statusHistory.push({
            status:
              "cancelled",

            note:
              `Cancelled by customer. Reason: ${reason}`,

            changedBy:
              userId,

            changedAt:
              now,
          });
        }

        await order.save({
          session,
        });

        cancelledOrderId =
          order._id;

        shouldEnsureRazorpayRefund =
          needsRazorpayRefund;
      }
    );

    if (
      !cancelledOrderId
    ) {
      throw createHttpError(
        "The cancellation transaction completed without returning the order.",
        500
      );
    }

    /*
     * -----------------------------------------------------
     * PAID RAZORPAY REFUND
     * -----------------------------------------------------
     *
     * Cancellation is already committed before the external
     * payment-gateway request.
     *
     * This prevents an order from being shipped while a
     * cancellation refund is waiting on the network.
     *
     * createFullRazorpayRefund() is idempotent, therefore
     * repeated cancellation requests safely reuse the same
     * refund attempt.
     */
    let refundResult =
      null;

    let refundError =
      null;

    if (
      shouldEnsureRazorpayRefund
    ) {
      try {
        refundResult =
          await createFullRazorpayRefund({
            orderNumber,

            reason:
              `Customer cancellation: ${reason}`
                .slice(
                  0,
                  500
                ),

            initiatedByUserId:
              userId,
          });
      } catch (error) {
        refundError =
          error;

        /*
         * Cancellation itself remains valid.
         *
         * Mark payment for admin review if Razorpay
         * could not complete/accept the automatic refund.
         */
        await Order.updateOne(
          {
            _id:
              cancelledOrderId,
          },
          {
            $set: {
              "payment.requiresReview":
                true,

              "payment.reviewReason":
                normalizeText(
                  `Customer cancellation refund requires review: ${
                    error?.message ||
                    "Refund submission failed."
                  }`
                ).slice(
                  0,
                  1000
                ),
            },
          }
        ).catch(
          (
            reviewError
          ) => {
            console.error(
              "Could not flag cancelled Razorpay order for payment review:",
              reviewError
                ?.message
            );
          }
        );
      }
    }

    /*
     * Return the complete latest order.
     *
     * This includes refunds[], allowing frontend refund UI
     * and polling to start immediately.
     */
    const cancelledOrder =
      await Order.findOne({
        _id:
          cancelledOrderId,

        "customer.user":
          userId,
      })
        .populate({
          path:
            "statusHistory.changedBy",

          select:
            "name email role",
        })
        .lean();

    if (
      !cancelledOrder
    ) {
      throw createHttpError(
        "The order was cancelled, but the updated order could not be loaded.",
        500
      );
    }

    const latestRefundStatus =
      normalizeText(
        refundResult
          ?.data
          ?.refund
          ?.status
      ).toLowerCase();

    let message =
      alreadyCancelled
        ? "This order is already cancelled."
        : "Order cancelled successfully.";

    if (
      shouldEnsureRazorpayRefund
    ) {
      if (
        latestRefundStatus ===
        "processed"
      ) {
        message =
          alreadyCancelled
            ? "This order is already cancelled and its Razorpay payment has been fully refunded."
            : "Order cancelled successfully and the Razorpay payment was fully refunded.";
      } else if (
        refundResult
      ) {
        message =
          alreadyCancelled
            ? "This order is already cancelled. Its Razorpay refund is being processed."
            : "Order cancelled successfully. Your Razorpay refund is being processed.";
      } else if (
        refundError
      ) {
        message =
          "Order cancelled successfully, but the Razorpay refund needs attention. The order has been flagged for secure refund review.";
      }
    }

    return response
      .status(200)
      .json({
        success:
          true,

        message,

        data: {
          order:
            cancelledOrder,

          refund:
            refundResult
              ?.data
              ?.refund ||
            null,

          refundWarning:
            refundError
              ? normalizeText(
                  refundError
                    ?.message ||
                  "The refund could not be submitted automatically."
                )
              : "",
        },
      });
  } catch (error) {
    console.error(
      "Cancel customer order error:",
      {
        name:
          error?.name,

        message:
          error?.message,

        statusCode:
          error?.statusCode,

        code:
          error?.code,

        stack:
          process.env
              .NODE_ENV ===
            "development"
              ? error?.stack
              : undefined,
      }
    );

    const statusCode =
      getErrorStatusCode(
        error
      );

    return response
      .status(
        statusCode
      )
      .json({
        success:
          false,

        message:
          error?.message ||
          "The order could not be cancelled.",
      });
  } finally {
    if (session) {
      try {
        await session
          .endSession();
      } catch (
        sessionError
      ) {
        console.error(
          "Cancellation session cleanup failed:",
          sessionError
            ?.message
        );
      }
    }
  }
}

/*
 * GET /api/orders/my-orders/:orderNumber
 *
 * Secure customer order details.
 */
export async function getMyOrderByNumber(
  request,
  response
) {
  try {
    const userId =
      request.user?._id;

    const orderNumber =
      normalizeText(
        request.params
          .orderNumber
      );

    if (!userId) {
      return response
        .status(401)
        .json({
          success:
            false,

          message:
            "Please sign in to view this order.",
        });
    }

    if (!orderNumber) {
      return response
        .status(400)
        .json({
          success:
            false,

          message:
            "Order number is required.",
        });
    }

    /*
     * Ownership check prevents one customer
     * from opening another customer's order.
     */
    const order =
      await Order.findOne({
        orderNumber,

        "customer.user":
          userId,
      })
        .populate({
          path:
            "statusHistory.changedBy",

          select:
            "name email role",
        })
        .lean();

    if (!order) {
      return response
        .status(404)
        .json({
          success:
            false,

          message:
            "This order could not be found or does not belong to your account.",
        });
    }

    return response
      .status(200)
      .json({
        success:
          true,

        message:
          "Order details loaded successfully.",

        data: {
          order,
        },
      });
  } catch (error) {
    console.error(
      "Get customer order error:",
      {
        name:
          error?.name,

        message:
          error?.message,

        stack:
          error?.stack,
      }
    );

    return response
      .status(500)
      .json({
        success:
          false,

        message:
          process.env
              .NODE_ENV ===
            "development"
              ? error.message
              : "Order details could not be loaded.",
      });
  }
}