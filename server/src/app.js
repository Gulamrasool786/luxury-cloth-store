import cors from "cors";

import express from "express";

import mongoose from "mongoose";

import adminOrderRoutes from "./routes/adminOrderRoutes.js";

import adminProductRoutes from "./routes/adminProductRoutes.js";

import authRoutes from "./routes/authRoutes.js";

import categoryRoutes from "./routes/categoryRoutes.js";

import orderRoutes from "./routes/orderRoutes.js";

import productRoutes from "./routes/productRoutes.js";

import razorpayWebhookRoutes from "./routes/razorpayWebhookRoutes.js";

import wishlistRoutes from "./routes/wishlistRoutes.js";

import reviewRoutes from "./routes/reviewRoutes.js";

import adminReviewRoutes from "./routes/adminReviewRoutes.js";

import addressRoutes from "./routes/addressRoutes.js";

const app =
  express();

app.disable(
  "x-powered-by"
);

/*
 * ======================================
 * RAZORPAY WEBHOOK
 * ======================================
 *
 * MUST be registered BEFORE express.json().
 *
 * The webhook router itself uses
 * express.raw().
 */
app.use(
  "/api/webhooks/razorpay",
  razorpayWebhookRoutes
);

/*
 * ======================================
 * CORS
 * ======================================
 *
 * Used by the frontend application.
 *
 * Razorpay webhook delivery is server-to-server,
 * therefore CORS is not required for the webhook.
 */
const allowedClientOrigins =
  new Set(
    [
      process.env
        .CLIENT_URL,

      ...String(
        process.env
          .CLIENT_URLS ||
          ""
      ).split(","),
    ]
      .map(
        (origin) =>
          String(
            origin ||
              ""
          )
            .trim()
            .replace(
              /\/+$/,
              ""
            )
      )
      .filter(
        Boolean
      )
  );

if (
  process.env
    .NODE_ENV !==
  "production"
) {
  allowedClientOrigins.add(
    "http://localhost:5173"
  );
}

app.use(
  cors({
    origin(
      requestOrigin,
      callback
    ) {
      /*
       * Requests without an Origin header include
       * server-to-server requests and API tools.
       */
      if (
        !requestOrigin
      ) {
        callback(
          null,
          true
        );

        return;
      }

      const normalizedOrigin =
        requestOrigin.replace(
          /\/+$/,
          ""
        );

      if (
        allowedClientOrigins.has(
          normalizedOrigin
        )
      ) {
        callback(
          null,
          true
        );

        return;
      }

      const error =
        new Error(
          "This website origin is not allowed to access the API."
        );

      error.statusCode =
        403;

      callback(
        error
      );
    },

    credentials:
      true,

    methods: [
      "GET",
      "POST",
      "PUT",
      "PATCH",
      "DELETE",
      "OPTIONS",
    ],

    allowedHeaders: [
      "Content-Type",
      "Authorization",
      "x-admin-key",
    ],
  })
);

/*
 * ======================================
 * NORMAL BODY PARSERS
 * ======================================
 *
 * These apply to all routes registered
 * AFTER the Razorpay webhook route.
 */
app.use(
  express.json({
    limit:
      "2mb",
  })
);

app.use(
  express.urlencoded({
    extended:
      true,

    limit:
      "2mb",
  })
);

app.use(
  "/api/account/addresses",
  addressRoutes
);

/*
 * ======================================
 * HEALTH CHECK
 * ======================================
 */
app.get(
  "/api/health",
  (
    request,
    response
  ) => {
    const databaseConnected =
      mongoose
        .connection
        .readyState ===
      1;

    return response
      .status(
        200
      )
      .json({
        success:
          true,

        message:
          "Luxury store backend is running",

        environment:
          process.env
            .NODE_ENV ||
          "development",

        database: {
          connected:
            databaseConnected,

          state:
            databaseConnected
              ? "connected"
              : "disconnected",

          name:
            mongoose
              .connection
              .name ||
            null,
        },

        timestamp:
          new Date()
            .toISOString(),
      });
  }
);

/*
 * ======================================
 * ADMIN ROUTES
 * ======================================
 */
app.use(
  "/api/admin/orders",
  adminOrderRoutes
);

app.use(
  "/api/admin",
  adminProductRoutes
);

app.use(
  "/api/admin/reviews",
  adminReviewRoutes
);
/*
 * ======================================
 * AUTH
 * ======================================
 */
app.use(
  "/api/auth",
  authRoutes
);

/*
 * ======================================
 * CATEGORY ROUTES
 * ======================================
 */
app.use(
  "/api/categories",
  categoryRoutes
);

/*
 * ======================================
 * PRODUCT ROUTES
 * ======================================
 */
app.use(
  "/api/products",
  productRoutes
);

/*
 * ======================================
 * ORDER ROUTES
 * ======================================
 */
app.use(
  "/api/orders",
  orderRoutes
);

app.use(
  "/api/wishlist",
  wishlistRoutes
);

app.use(
  "/api",
  reviewRoutes
);

/*
 * ======================================
 * 404
 * ======================================
 */
app.use(
  (
    request,
    response
  ) => {
    return response
      .status(
        404
      )
      .json({
        success:
          false,

        message:
          `Route not found: ${request.method} ${request.originalUrl}`,
      });
  }
);

/*
 * ======================================
 * GLOBAL ERROR HANDLER
 * ======================================
 */
app.use(
  (
    error,
    request,
    response,
    next
  ) => {
    console.error(
      "Unhandled API error:",
      {
        name:
          error
            ?.name,

        message:
          error
            ?.message,

        code:
          error
            ?.code,

        statusCode:
          error
            ?.statusCode,

        stack:
          process.env
            .NODE_ENV ===
          "development"
            ? error
                ?.stack
            : undefined,
      }
    );

    if (
      response
        .headersSent
    ) {
      return next(
        error
      );
    }

    let statusCode =
      Number(
        error
          ?.statusCode
      ) ||
      500;

    if (
      error
        ?.name ===
        "ValidationError" ||
      error
        ?.name ===
        "CastError"
    ) {
      statusCode =
        400;
    }

    if (
      error
        ?.code ===
      11000
    ) {
      statusCode =
        409;
    }

    const isProduction =
      process.env
        .NODE_ENV ===
      "production";

    return response
      .status(
        statusCode
      )
      .json({
        success:
          false,

        message:
          isProduction &&
          statusCode >=
            500
            ? "Internal server error"
            : error
                ?.message ||
              "Internal server error",

        ...(
          !isProduction && {
            errorName:
              error
                ?.name ||
              "Error",

            errorCode:
              error
                ?.code ||
              null,

            stack:
              error
                ?.stack,
          }
        ),
      });
  }
);

export default app;