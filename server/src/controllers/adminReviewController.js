import mongoose from "mongoose";

import Product from "../models/Product.js";
import Review from "../models/Review.js";
import User from "../models/User.js";

/*
 * =====================================================
 * CONSTANTS
 * =====================================================
 */

const REVIEW_STATUSES = [
  "published",
  "hidden",
];

const DEFAULT_LIMIT = 12;
const MAX_LIMIT = 50;

/*
 * =====================================================
 * HELPERS
 * =====================================================
 */

function normalizeText(value) {
  return String(
    value || ""
  ).trim();
}

function escapeRegex(value) {
  return String(
    value || ""
  ).replace(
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

  return (
    Number.isInteger(
      parsed
    ) &&
    parsed > 0
  )
    ? parsed
    : fallback;
}

function roundRating(value) {
  const numeric =
    Number(value || 0);

  if (
    !Number.isFinite(
      numeric
    )
  ) {
    return 0;
  }

  return (
    Math.round(
      numeric * 10
    ) / 10
  );
}

/*
 * =====================================================
 * PRODUCT RATING SYNCHRONIZATION
 * =====================================================
 *
 * Only reviews with:
 *
 * status = "published"
 *
 * contribute to the public product rating.
 */

async function syncProductRating(
  productId
) {
  if (
    !mongoose.isValidObjectId(
      productId
    )
  ) {
    return {
      average: 0,
      count: 0,
    };
  }

  const objectId =
    new mongoose.Types.ObjectId(
      productId
    );

  const aggregation =
    await Review.aggregate([
      {
        $match: {
          product:
            objectId,

          status:
            "published",
        },
      },

      {
        $group: {
          _id: null,

          average: {
            $avg:
              "$rating",
          },

          count: {
            $sum: 1,
          },
        },
      },
    ]);

  const stats =
    aggregation[0] || {
      average: 0,
      count: 0,
    };

  const rating = {
    average:
      roundRating(
        stats.average
      ),

    count:
      Number(
        stats.count || 0
      ),
  };

  await Product.findByIdAndUpdate(
    productId,
    {
      $set: {
        "ratings.average":
          rating.average,

        "ratings.count":
          rating.count,
      },
    }
  );

  return rating;
}

/*
 * =====================================================
 * BUILD SEARCH QUERY
 * =====================================================
 *
 * Admin can search by:
 *
 * - review title
 * - review text
 * - order number
 * - customer name
 * - customer email
 * - product name
 * - product slug
 * - brand name
 */

async function buildSearchQuery(
  search
) {
  const normalizedSearch =
    normalizeText(search);

  if (!normalizedSearch) {
    return {};
  }

  const safeSearch =
    escapeRegex(
      normalizedSearch
    );

  const regex =
    new RegExp(
      safeSearch,
      "i"
    );

  const [
    matchingUsers,
    matchingProducts,
  ] =
    await Promise.all([
      User.find({
        $or: [
          {
            name: regex,
          },
          {
            email: regex,
          },
        ],
      })
        .select("_id")
        .limit(100)
        .lean(),

      Product.find({
        $or: [
          {
            name: regex,
          },
          {
            slug: regex,
          },
          {
            "brand.name":
              regex,
          },
        ],
      })
        .select("_id")
        .limit(100)
        .lean(),
    ]);

  const userIds =
    matchingUsers.map(
      (user) =>
        user._id
    );

  const productIds =
    matchingProducts.map(
      (product) =>
        product._id
    );

  const conditions = [
    {
      title: regex,
    },

    {
      comment: regex,
    },

    {
      orderNumber:
        regex,
    },
  ];

  if (
    userIds.length > 0
  ) {
    conditions.push({
      user: {
        $in:
          userIds,
      },
    });
  }

  if (
    productIds.length >
    0
  ) {
    conditions.push({
      product: {
        $in:
          productIds,
      },
    });
  }

  return {
    $or:
      conditions,
  };
}

/*
 * =====================================================
 * GET /api/admin/reviews
 * =====================================================
 *
 * Admin review management listing.
 */

export async function listAdminReviews(
  request,
  response
) {
  try {
    const page =
      parsePositiveInteger(
        request.query?.page,
        1
      );

    const requestedLimit =
      parsePositiveInteger(
        request.query?.limit,
        DEFAULT_LIMIT
      );

    const limit =
      Math.min(
        requestedLimit,
        MAX_LIMIT
      );

    const status =
      normalizeText(
        request.query?.status ||
          "all"
      ).toLowerCase();

    const ratingText =
      normalizeText(
        request.query?.rating ||
          "all"
      ).toLowerCase();

    const verified =
      normalizeText(
        request.query
          ?.verified ||
          "all"
      ).toLowerCase();

    const search =
      normalizeText(
        request.query?.search
      );

    const sort =
      normalizeText(
        request.query?.sort ||
          "newest"
      ).toLowerCase();

    /*
     * -----------------------------------------------
     * FILTER VALIDATION
     * -----------------------------------------------
     */

    if (
      status !== "all" &&
      !REVIEW_STATUSES.includes(
        status
      )
    ) {
      return response
        .status(400)
        .json({
          success: false,

          message:
            "Invalid review status filter.",
        });
    }

    let rating = null;

    if (
      ratingText !== "all"
    ) {
      const parsedRating =
        Number.parseInt(
          ratingText,
          10
        );

      if (
        !Number.isInteger(
          parsedRating
        ) ||
        parsedRating < 1 ||
        parsedRating > 5
      ) {
        return response
          .status(400)
          .json({
            success: false,

            message:
              "Rating filter must be between 1 and 5.",
          });
      }

      rating =
        parsedRating;
    }

    if (
      ![
        "all",
        "true",
        "false",
      ].includes(
        verified
      )
    ) {
      return response
        .status(400)
        .json({
          success: false,

          message:
            "Invalid verified-purchase filter.",
        });
    }

    /*
     * -----------------------------------------------
     * QUERY
     * -----------------------------------------------
     */

    const query = {
      ...(await buildSearchQuery(
        search
      )),
    };

    if (
      status !== "all"
    ) {
      query.status =
        status;
    }

    if (
      rating !== null
    ) {
      query.rating =
        rating;
    }

    if (
      verified !== "all"
    ) {
      query.verifiedPurchase =
        verified ===
        "true";
    }

    /*
     * -----------------------------------------------
     * SORT
     * -----------------------------------------------
     */

    const sortOptions = {
      newest: {
        createdAt: -1,
      },

      oldest: {
        createdAt: 1,
      },

      highest: {
        rating: -1,
        createdAt: -1,
      },

      lowest: {
        rating: 1,
        createdAt: -1,
      },
    };

    const sortQuery =
      sortOptions[sort] ||
      sortOptions.newest;

    const skip =
      (page - 1) *
      limit;

    /*
     * -----------------------------------------------
     * DATA + FILTERED COUNT
     * -----------------------------------------------
     */

    const [
      reviews,
      totalReviews,
    ] =
      await Promise.all([
        Review.find(
          query
        )
          .populate({
            path: "user",

            select:
              "name email role",
          })
          .populate({
            path: "product",

            select:
              "name slug brand media ratings status",
          })
          .populate({
            path:
              "purchaseOrder",

            select:
              "orderNumber orderStatus fulfillment.deliveredAt deliveredAt",
          })
          .sort(
            sortQuery
          )
          .skip(skip)
          .limit(limit)
          .lean(),

        Review.countDocuments(
          query
        ),
      ]);

    /*
     * -----------------------------------------------
     * GLOBAL SUMMARY
     * -----------------------------------------------
     */

    const [
      totalCount,
      publishedCount,
      hiddenCount,
      verifiedCount,
      ratingAggregation,
    ] =
      await Promise.all([
        Review.countDocuments(),

        Review.countDocuments({
          status:
            "published",
        }),

        Review.countDocuments({
          status:
            "hidden",
        }),

        Review.countDocuments({
          verifiedPurchase:
            true,
        }),

        Review.aggregate([
          {
            $group: {
              _id: null,

              average: {
                $avg:
                  "$rating",
              },
            },
          },
        ]),
      ]);

    const averageRating =
      roundRating(
        ratingAggregation[0]
          ?.average || 0
      );

    const totalPages =
      Math.max(
        Math.ceil(
          totalReviews /
            limit
        ),
        1
      );

    return response
      .status(200)
      .json({
        success: true,

        data: {
          reviews,

          summary: {
            totalReviews:
              totalCount,

            published:
              publishedCount,

            hidden:
              hiddenCount,

            verified:
              verifiedCount,

            averageRating,
          },

          pagination: {
            page,
            limit,

            totalReviews,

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
      "List admin reviews error:",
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
        success: false,

        message:
          "Admin reviews could not be loaded.",
      });
  }
}

/*
 * =====================================================
 * PATCH /api/admin/reviews/:reviewId/status
 * =====================================================
 *
 * Body:
 *
 * {
 *   status: "published"
 * }
 *
 * or
 *
 * {
 *   status: "hidden"
 * }
 */

export async function updateAdminReviewStatus(
  request,
  response
) {
  try {
    const reviewId =
      normalizeText(
        request.params
          ?.reviewId
      );

    const nextStatus =
      normalizeText(
        request.body?.status
      ).toLowerCase();

    /*
     * -----------------------------------------------
     * VALIDATION
     * -----------------------------------------------
     */

    if (
      !mongoose.isValidObjectId(
        reviewId
      )
    ) {
      return response
        .status(400)
        .json({
          success: false,

          message:
            "Invalid review ID.",
        });
    }

    if (
      !REVIEW_STATUSES.includes(
        nextStatus
      )
    ) {
      return response
        .status(400)
        .json({
          success: false,

          message:
            'Review status must be "published" or "hidden".',
        });
    }

    /*
     * -----------------------------------------------
     * REVIEW
     * -----------------------------------------------
     */

    const review =
      await Review.findById(
        reviewId
      );

    if (!review) {
      return response
        .status(404)
        .json({
          success: false,

          message:
            "Review could not be found.",
        });
    }

    const productId =
      String(
        review.product ||
          ""
      );

    /*
     * -----------------------------------------------
     * NO-OP
     * -----------------------------------------------
     */

    if (
      review.status ===
      nextStatus
    ) {
      await review.populate([
        {
          path: "user",

          select:
            "name email role",
        },

        {
          path: "product",

          select:
            "name slug brand media ratings status",
        },

        {
          path:
            "purchaseOrder",

          select:
            "orderNumber orderStatus fulfillment.deliveredAt deliveredAt",
        },
      ]);

      return response
        .status(200)
        .json({
          success: true,

          message:
            `Review is already ${nextStatus}.`,

          data: {
            review,

            productRating:
              review.product
                ?.ratings || {
                average: 0,
                count: 0,
              },
          },
        });
    }

    /*
     * -----------------------------------------------
     * UPDATE
     * -----------------------------------------------
     */

    review.status =
      nextStatus;

    await review.save();

    /*
     * Rating must be recalculated after moderation.
     */

    const productRating =
      await syncProductRating(
        productId
      );

    await review.populate([
      {
        path: "user",

        select:
          "name email role",
      },

      {
        path: "product",

        select:
          "name slug brand media ratings status",
      },

      {
        path:
          "purchaseOrder",

        select:
          "orderNumber orderStatus fulfillment.deliveredAt deliveredAt",
      },
    ]);

    console.log(
      "Admin review moderation:",
      {
        adminUserId:
          String(
            request.user?._id ||
              ""
          ),

        reviewId:
          String(
            review._id
          ),

        productId,

        status:
          nextStatus,

        productRating,
      }
    );

    return response
      .status(200)
      .json({
        success: true,

        message:
          nextStatus ===
          "hidden"
            ? "Review hidden successfully."
            : "Review published successfully.",

        data: {
          review,
          productRating,
        },
      });
  } catch (error) {
    console.error(
      "Update admin review status error:",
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
        success: false,

        message:
          "Review moderation could not be completed.",
      });
  }
}