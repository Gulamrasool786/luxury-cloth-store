import mongoose from "mongoose";

import Order from "../models/Order.js";
import ProductVariant from "../models/ProductVariant.js";

const ORDER_STATUSES = [
  "placed",
  "confirmed",
  "processing",
  "shipped",
  "delivered",
  "cancelled",
  "returned",
];

const PAYMENT_STATUSES = [
  "pending",
  "unpaid",
  "paid",
  "failed",
  "refunded",
];

const STATUS_TRANSITIONS = {
  placed: [
    "confirmed",
    "cancelled",
  ],

  confirmed: [
    "processing",
    "cancelled",
  ],

  processing: [
    "shipped",
    "cancelled",
  ],

  shipped: [
    "delivered",
  ],

  delivered: [
    "returned",
  ],

  cancelled: [],

  returned: [],
};

function normalizeText(value) {
  return String(
    value || ""
  ).trim();
}

function escapeRegex(value) {
  return value.replace(
    /[.*+?^${}()|[\]\\]/g,
    "\\$&"
  );
}

function parsePositiveInteger(
  value,
  fallback
) {
  const parsed =
    Number.parseInt(
      value,
      10
    );

  if (
    !Number.isInteger(
      parsed
    ) ||
    parsed < 1
  ) {
    return fallback;
  }

  return parsed;
}

function getOrderSort(sort) {
  const sortOptions = {
    newest: {
      createdAt: -1,
    },

    oldest: {
      createdAt: 1,
    },

    highest: {
      "totals.grandTotal": -1,
    },

    lowest: {
      "totals.grandTotal": 1,
    },
  };

  return (
    sortOptions[sort] ||
    sortOptions.newest
  );
}

function buildOrderQuery(
  request
) {
  const status =
    normalizeText(
      request.query.status
    ).toLowerCase();

  const paymentStatus =
    normalizeText(
      request.query
        .paymentStatus
    ).toLowerCase();

  const search =
    normalizeText(
      request.query.search
    );

  const dateFrom =
    normalizeText(
      request.query.dateFrom
    );

  const dateTo =
    normalizeText(
      request.query.dateTo
    );

  const query = {};

  if (
    status &&
    status !== "all" &&
    ORDER_STATUSES.includes(
      status
    )
  ) {
    query.orderStatus =
      status;
  }

  if (
    paymentStatus &&
    paymentStatus !==
      "all" &&
    PAYMENT_STATUSES.includes(
      paymentStatus
    )
  ) {
    query["payment.status"] =
      paymentStatus;
  }

  if (search) {
    const searchRegex =
      new RegExp(
        escapeRegex(search),
        "i"
      );

    query.$or = [
      {
        orderNumber:
          searchRegex,
      },

      {
        "shippingAddress.fullName":
          searchRegex,
      },

      {
        "shippingAddress.email":
          searchRegex,
      },

      {
        "shippingAddress.phone":
          searchRegex,
      },

      {
        "customer.email":
          searchRegex,
      },

      {
        "customer.name":
          searchRegex,
      },
    ];
  }

  if (dateFrom || dateTo) {
    query.createdAt = {};

    if (dateFrom) {
      const fromDate =
        new Date(
          `${dateFrom}T00:00:00.000Z`
        );

      if (
        !Number.isNaN(
          fromDate.getTime()
        )
      ) {
        query.createdAt.$gte =
          fromDate;
      }
    }

    if (dateTo) {
      const toDate =
        new Date(
          `${dateTo}T23:59:59.999Z`
        );

      if (
        !Number.isNaN(
          toDate.getTime()
        )
      ) {
        query.createdAt.$lte =
          toDate;
      }
    }

    if (
      Object.keys(
        query.createdAt
      ).length === 0
    ) {
      delete query.createdAt;
    }
  }

  return query;
}

async function getOrderSummary() {
  const [summary] =
    await Order.aggregate([
      {
        $group: {
          _id: null,

          totalOrders: {
            $sum: 1,
          },

          totalRevenue: {
            $sum: {
              $ifNull: [
                "$totals.grandTotal",
                0,
              ],
            },
          },

          placed: {
            $sum: {
              $cond: [
                {
                  $eq: [
                    "$orderStatus",
                    "placed",
                  ],
                },
                1,
                0,
              ],
            },
          },

          processing: {
            $sum: {
              $cond: [
                {
                  $in: [
                    "$orderStatus",
                    [
                      "confirmed",
                      "processing",
                    ],
                  ],
                },
                1,
                0,
              ],
            },
          },

          shipped: {
            $sum: {
              $cond: [
                {
                  $eq: [
                    "$orderStatus",
                    "shipped",
                  ],
                },
                1,
                0,
              ],
            },
          },

          delivered: {
            $sum: {
              $cond: [
                {
                  $eq: [
                    "$orderStatus",
                    "delivered",
                  ],
                },
                1,
                0,
              ],
            },
          },

          cancelled: {
            $sum: {
              $cond: [
                {
                  $eq: [
                    "$orderStatus",
                    "cancelled",
                  ],
                },
                1,
                0,
              ],
            },
          },
        },
      },
    ]);

  return {
    totalOrders:
      summary?.totalOrders ||
      0,

    totalRevenue:
      summary?.totalRevenue ||
      0,

    placed:
      summary?.placed || 0,

    processing:
      summary?.processing ||
      0,

    shipped:
      summary?.shipped || 0,

    delivered:
      summary?.delivered ||
      0,

    cancelled:
      summary?.cancelled ||
      0,
  };
}

export async function listAdminOrders(
  request,
  response
) {
  try {
    const page =
      parsePositiveInteger(
        request.query.page,
        1
      );

    const limit =
      Math.min(
        parsePositiveInteger(
          request.query.limit,
          12
        ),
        100
      );

    const skip =
      (page - 1) *
      limit;

    const sort =
      normalizeText(
        request.query.sort
      ).toLowerCase();

    const query =
      buildOrderQuery(
        request
      );

    const [
      orders,
      totalOrders,
      summary,
    ] = await Promise.all([
      Order.find(query)
        .sort(
          getOrderSort(sort)
        )
        .skip(skip)
        .limit(limit)
        .populate({
          path:
            "customer.user",

          select:
            "name email phone role",
        })
        .lean(),

      Order.countDocuments(
        query
      ),

      getOrderSummary(),
    ]);

    const totalPages =
      Math.max(
        Math.ceil(
          totalOrders /
            limit
        ),
        1
      );

    return response
      .status(200)
      .json({
        success: true,

        data: {
          orders,
          summary,

          pagination: {
            page,
            limit,
            totalOrders,
            totalPages,

            hasPreviousPage:
              page > 1,

            hasNextPage:
              page <
              totalPages,
          },
        },
      });
  } catch (error) {
    console.error(
      "Admin order list error:",
      error
    );

    return response
      .status(500)
      .json({
        success: false,

        message:
          process.env.NODE_ENV ===
          "development"
            ? error.message
            : "Admin orders could not be loaded.",
      });
  }
}

export async function getAdminOrderByNumber(
  request,
  response
) {
  try {
    const orderNumber =
      normalizeText(
        request.params
          .orderNumber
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
      }).select("+paymentHistory +invoice +invoiceHistory")
        .populate({
          path:
            "customer.user",

          select:
            "name email phone role isActive",
        })
        .populate({
          path:
            "statusHistory.changedBy",

          select:
            "name email role",
        })
        .populate({
          path:
            "cancellation.cancelledBy",

          select:
            "name email role",
        })
        .lean();

    if (!order) {
      return response
        .status(404)
        .json({
          success: false,

          message:
            "Order could not be found.",
        });
    }

    return response
      .status(200)
      .json({
        success: true,

        data: {
          order,
        },
      });
  } catch (error) {
    console.error(
      "Admin order details error:",
      error
    );

    return response
      .status(500)
      .json({
        success: false,

        message:
          process.env.NODE_ENV ===
          "development"
            ? error.message
            : "Admin order details could not be loaded.",
      });
  }
}

export async function updateAdminOrderStatus(
  request,
  response
) {
  const session =
    await mongoose.startSession();

  try {
    const orderNumber =
      normalizeText(
        request.params
          .orderNumber
      );

    const nextStatus =
      normalizeText(
        request.body?.status
      ).toLowerCase();

    const note =
      normalizeText(
        request.body?.note
      );

    const courierName =
      normalizeText(
        request.body
          ?.courierName
      );

    const trackingNumber =
      normalizeText(
        request.body
          ?.trackingNumber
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
      !ORDER_STATUSES.includes(
        nextStatus
      )
    ) {
      return response
        .status(400)
        .json({
          success: false,

          message:
            "The selected order status is invalid.",
        });
    }

    await session.withTransaction(
      async () => {
        const order =
          await Order.findOne({
            orderNumber,
          }).session(session);

        if (!order) {
          const error =
            new Error(
              "Order could not be found."
            );

          error.statusCode = 404;

          throw error;
        }

        const currentStatus =
          normalizeText(
            order.orderStatus
          ).toLowerCase() ||
          "placed";

        if (
          currentStatus ===
          nextStatus
        ) {
          const error =
            new Error(
              `The order is already marked as ${nextStatus}.`
            );

          error.statusCode = 400;

          throw error;
        }

        const allowedNextStatuses =
          STATUS_TRANSITIONS[
            currentStatus
          ] || [];

        if (
          !allowedNextStatuses.includes(
            nextStatus
          )
        ) {
          const error =
            new Error(
              `Order status cannot move from ${currentStatus} to ${nextStatus}.`
            );

          error.statusCode = 400;

          throw error;
        }

        if (
          nextStatus ===
            "cancelled" &&
          !note
        ) {
          const error =
            new Error(
              "A cancellation reason is required."
            );

          error.statusCode = 400;

          throw error;
        }

        const now =
          new Date();

        /*
         * Restore stock only once when
         * an order is cancelled.
         */
        if (
          nextStatus ===
            "cancelled" &&
          !order.cancellation
            ?.stockRestored
        ) {
          const stockOperations =
            (
              order.orderItems ||
              []
            )
              .filter(
                (item) =>
                  item.variant &&
                  Number(
                    item.quantity
                  ) > 0
              )
              .map(
                (item) => ({
                  updateOne: {
                    filter: {
                      _id:
                        item.variant,
                    },

                    update: {
                      $inc: {
                        stock:
                          Number(
                            item.quantity
                          ),
                      },
                    },
                  },
                })
              );

          if (
            stockOperations.length >
            0
          ) {
            await ProductVariant.bulkWrite(
              stockOperations,
              {
                session,
              }
            );
          }

          order.set(
            "cancellation",
            {
              reason: note,

              cancelledAt:
                now,

              cancelledBy:
                request.user._id,

              stockRestored:
                true,
            }
          );
        }

        if (
          nextStatus ===
          "shipped"
        ) {
          if (
            courierName
          ) {
            order.set(
              "fulfillment.courierName",
              courierName
            );
          }

          if (
            trackingNumber
          ) {
            order.set(
              "fulfillment.trackingNumber",
              trackingNumber
            );
          }

          order.set(
            "fulfillment.shippedAt",
            now
          );
        }

        if (
          nextStatus ===
          "delivered"
        ) {
          order.set(
            "fulfillment.deliveredAt",
            now
          );
        }

        order.orderStatus =
          nextStatus;

        if (
          !Array.isArray(
            order.statusHistory
          )
        ) {
          order.statusHistory =
            [];
        }

        order.statusHistory.push(
          {
            status:
              nextStatus,

            note:
              note ||
              `Order status changed to ${nextStatus}.`,

            changedBy:
              request.user._id,

            changedAt:
              now,
          }
        );

        await order.save({
          session,
        });
      }
    );

    const updatedOrder =
      await Order.findOne({
        orderNumber,
      })
        .populate({
          path:
            "customer.user",

          select:
            "name email phone role",
        })
        .populate({
          path:
            "statusHistory.changedBy",

          select:
            "name email role",
        })
        .lean();

    return response
      .status(200)
      .json({
        success: true,

        message:
          "Order status updated successfully.",

        data: {
          order:
            updatedOrder,
        },
      });
  } catch (error) {
    console.error(
      "Admin status update error:",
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
          process.env.NODE_ENV ===
            "development" ||
          error.statusCode
            ? error.message
            : "Order status could not be updated.",
      });
  } finally {
    await session.endSession();
  }
}