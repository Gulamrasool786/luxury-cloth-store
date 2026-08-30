import Order from "../models/Order.js";

/**
 * GET /api/orders/my-orders/:orderNumber/invoice
 *
 * Allows an authenticated customer to access only
 * an invoice belonging to their own order.
 */
export async function getMyInvoice(
  request,
  response
) {
  try {
    const orderNumber = String(
      request.params.orderNumber || ""
    ).trim();

    const userId =
      request.user?._id ||
      request.user?.id;

    if (!userId) {
      return response.status(401).json({
        success: false,
        message:
          "Please sign in to view your invoice.",
      });
    }

    if (!orderNumber) {
      return response.status(400).json({
        success: false,
        message:
          "Order number is required.",
      });
    }

    /*
     * Important:
     * invoice is explicitly selected here.
     *
     * This works even when invoice has
     * select: false in the Order schema.
     */
    const order = await Order.findOne({
      orderNumber,
      "customer.user": userId,
    })
      .select({
        orderNumber: 1,
        orderItems: 1,
        shippingAddress: 1,
        payment: 1,
        totals: 1,
        customer: 1,
        invoice: 1,
        placedAt: 1,
        createdAt: 1,
      })
      .lean();

    if (!order) {
      console.log(
        "Customer invoice order rejected:",
        {
          orderNumber,
          userId: String(userId),
        }
      );

      return response.status(404).json({
        success: false,
        message:
          "This order could not be found or does not belong to your account.",
      });
    }

    const invoice =
      order.invoice || null;

    console.log(
      "Customer invoice diagnostic:",
      {
        orderNumber:
          order.orderNumber,

        customerId:
          String(userId),

        invoiceExists:
          Boolean(invoice),

        invoiceNumber:
          invoice?.invoiceNumber ||
          null,

        invoiceStatus:
          invoice?.status ||
          invoice?.invoiceStatus ||
          null,

        invoiceKeys:
          invoice
            ? Object.keys(invoice)
            : [],
      }
    );

    if (
      !invoice ||
      !invoice.invoiceNumber
    ) {
      return response.status(404).json({
        success: false,
        message:
          "The invoice has not been issued yet.",
      });
    }

    const invoiceStatus = String(
      invoice.status ||
      invoice.invoiceStatus ||
      "issued"
    )
      .trim()
      .toLowerCase();

    if (
      ![
        "issued",
        "void",
      ].includes(invoiceStatus)
    ) {
      return response.status(404).json({
        success: false,
        message:
          "The invoice is not currently available.",
      });
    }

    return response.status(200).json({
      success: true,

      data: {
        order: {
          orderNumber:
            order.orderNumber,

          orderItems:
            order.orderItems ||
            [],

          shippingAddress:
            order.shippingAddress ||
            {},

          payment:
            order.payment ||
            {},

          totals:
            order.totals ||
            {},

          placedAt:
            order.placedAt,

          createdAt:
            order.createdAt,
        },

        invoice,
      },
    });
  } catch (error) {
    console.error(
      "Get customer invoice error:",
      {
        name:
          error?.name,

        message:
          error?.message,

        stack:
          error?.stack,
      }
    );

    return response.status(500).json({
      success: false,

      message:
        process.env.NODE_ENV ===
        "development"
          ? error.message
          : "Invoice could not be loaded.",
    });
  }
}

/**
 * GET /api/admin/orders/:orderNumber/invoice
 */
export async function getAdminInvoice(
  request,
  response
) {
  try {
    const orderNumber = String(
      request.params.orderNumber || ""
    ).trim();

    if (!orderNumber) {
      return response.status(400).json({
        success: false,
        message:
          "Order number is required.",
      });
    }

    const order = await Order.findOne({
      orderNumber,
    })
      .select({
        orderNumber: 1,
        orderItems: 1,
        shippingAddress: 1,
        payment: 1,
        totals: 1,
        customer: 1,
        invoice: 1,
        placedAt: 1,
        createdAt: 1,
      })
      .lean();

    if (!order) {
      return response.status(404).json({
        success: false,
        message:
          "Order could not be found.",
      });
    }

    const invoice =
      order.invoice || null;

    if (
      !invoice ||
      !invoice.invoiceNumber
    ) {
      return response.status(404).json({
        success: false,
        message:
          "The invoice has not been issued yet.",
      });
    }

    return response.status(200).json({
      success: true,

      data: {
        order,
        invoice,
      },
    });
  } catch (error) {
    console.error(
      "Get admin invoice error:",
      error
    );

    return response.status(500).json({
      success: false,
      message:
        "Admin invoice could not be loaded.",
    });
  }
}