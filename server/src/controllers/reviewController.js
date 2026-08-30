import mongoose from "mongoose";

import Order from "../models/Order.js";
import Product from "../models/Product.js";
import Review from "../models/Review.js";

function normalizeText(value) {
  return String(
    value || ""
  ).trim();
}

function getUserId(request) {
  return (
    request.user?._id ||
    null
  );
}

function validateObjectId(id) {
  return (
    Boolean(id) &&
    mongoose.isValidObjectId(
      id
    )
  );
}

/*
 * =====================================================
 * SYNC PRODUCT RATING
 * =====================================================
 */

async function syncProductRating(
  productId
) {
  const [summary] =
    await Review.aggregate([
      {
        $match: {
          product:
            new mongoose.Types.ObjectId(
              productId
            ),

          status:
            "published",
        },
      },

      {
        $group: {
          _id: null,

          average: {
            $avg: "$rating",
          },

          count: {
            $sum: 1,
          },
        },
      },
    ]);

  const average =
    summary?.average
      ? Number(
          summary.average.toFixed(
            1
          )
        )
      : 0;

  const count =
    Number(
      summary?.count ||
        0
    );

  await Product.findByIdAndUpdate(
    productId,
    {
      $set: {
        "ratings.average":
          average,

        "ratings.count":
          count,
      },
    }
  );

  return {
    average,
    count,
  };
}

/*
 * =====================================================
 * VERIFY PURCHASE
 * =====================================================
 */

async function findDeliveredPurchase({
  userId,
  productId,
}) {
  return Order.findOne({
    "customer.user":
      userId,

    orderStatus:
      "delivered",

    "orderItems.product":
      productId,
  })
    .sort({
      "fulfillment.deliveredAt":
        -1,
    })
    .select(
      "_id orderNumber fulfillment.deliveredAt"
    )
    .lean();
}

/*
 * =====================================================
 * PUBLIC PRODUCT REVIEWS
 *
 * GET /api/products/:productId/reviews
 * =====================================================
 */

export async function getProductReviews(
  request,
  response
) {
  try {
    const productId =
      normalizeText(
        request.params
          .productId
      );

    if (
      !validateObjectId(
        productId
      )
    ) {
      return response
        .status(400)
        .json({
          success: false,

          message:
            "A valid product ID is required.",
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
            30
          )
        : 10;

    const product =
      await Product.findOne({
        _id:
          productId,

        status:
          "published",
      })
        .select(
          "name slug ratings"
        )
        .lean();

    if (!product) {
      return response
        .status(404)
        .json({
          success: false,

          message:
            "Product could not be found.",
        });
    }

    const match = {
      product:
        new mongoose.Types.ObjectId(
          productId
        ),

      status:
        "published",
    };

    const [
      reviews,
      totalReviews,
      distribution,
    ] =
      await Promise.all([
        Review.find(
          match
        )
          .sort({
            createdAt:
              -1,
          })
          .skip(
            (page - 1) *
              limit
          )
          .limit(
            limit
          )
          .populate({
            path: "user",

            select:
              "name",
          })
          .lean(),

        Review.countDocuments(
          match
        ),

        Review.aggregate([
          {
            $match:
              match,
          },

          {
            $group: {
              _id:
                "$rating",

              count: {
                $sum: 1,
              },
            },
          },
        ]),
      ]);

    const ratingDistribution = {
      5: 0,
      4: 0,
      3: 0,
      2: 0,
      1: 0,
    };

    distribution.forEach(
      (entry) => {
        ratingDistribution[
          entry._id
        ] =
          entry.count;
      }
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

          ratingSummary: {
            average:
              Number(
                product
                  ?.ratings
                  ?.average ||
                  0
              ),

            count:
              Number(
                product
                  ?.ratings
                  ?.count ||
                  0
              ),

            distribution:
              ratingDistribution,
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
      "Get product reviews error:",
      error
    );

    return response
      .status(500)
      .json({
        success: false,

        message:
          "Reviews could not be loaded.",
      });
  }
}

/*
 * =====================================================
 * REVIEW ELIGIBILITY
 *
 * GET /api/products/:productId/reviews/eligibility
 * =====================================================
 */

export async function getReviewEligibility(
  request,
  response
) {
  try {
    const userId =
      getUserId(
        request
      );

    const productId =
      normalizeText(
        request.params
          .productId
      );

    if (
      !validateObjectId(
        productId
      )
    ) {
      return response
        .status(400)
        .json({
          success: false,

          message:
            "A valid product ID is required.",
        });
    }

    const [
      deliveredOrder,
      existingReview,
    ] =
      await Promise.all([
        findDeliveredPurchase({
          userId,
          productId,
        }),

        Review.findOne({
          user:
            userId,

          product:
            productId,
        })
          .select(
            "_id rating title comment createdAt updatedAt"
          )
          .lean(),
      ]);

    return response
      .status(200)
      .json({
        success: true,

        data: {
          hasDeliveredPurchase:
            Boolean(
              deliveredOrder
            ),

          hasReviewed:
            Boolean(
              existingReview
            ),

          canReview:
            Boolean(
              deliveredOrder
            ) &&
            !existingReview,

          review:
            existingReview ||
            null,
        },
      });
  } catch (error) {
    console.error(
      "Review eligibility error:",
      error
    );

    return response
      .status(500)
      .json({
        success: false,

        message:
          "Review eligibility could not be checked.",
      });
  }
}

/*
 * =====================================================
 * CREATE REVIEW
 *
 * POST /api/products/:productId/reviews
 * =====================================================
 */

export async function createReview(
  request,
  response
) {
  try {
    const userId =
      getUserId(
        request
      );

    const productId =
      normalizeText(
        request.params
          .productId
      );

    const rating =
      Number(
        request.body
          ?.rating
      );

    const title =
      normalizeText(
        request.body
          ?.title
      );

    const comment =
      normalizeText(
        request.body
          ?.comment
      );

    if (
      !validateObjectId(
        productId
      )
    ) {
      return response
        .status(400)
        .json({
          success: false,

          message:
            "A valid product ID is required.",
        });
    }

    if (
      !Number.isInteger(
        rating
      ) ||
      rating < 1 ||
      rating > 5
    ) {
      return response
        .status(400)
        .json({
          success: false,

          message:
            "Rating must be between 1 and 5.",
        });
    }

    if (
      comment.length <
      10
    ) {
      return response
        .status(400)
        .json({
          success: false,

          message:
            "Please write at least 10 characters in your review.",
        });
    }

    if (
      comment.length >
      1500
    ) {
      return response
        .status(400)
        .json({
          success: false,

          message:
            "Review cannot exceed 1500 characters.",
        });
    }

    const product =
      await Product.findOne({
        _id:
          productId,

        status:
          "published",
      })
        .select(
          "_id"
        )
        .lean();

    if (!product) {
      return response
        .status(404)
        .json({
          success: false,

          message:
            "Product is not available.",
        });
    }

    const deliveredOrder =
      await findDeliveredPurchase({
        userId,
        productId,
      });

    if (
      !deliveredOrder
    ) {
      return response
        .status(403)
        .json({
          success: false,

          message:
            "Only customers who have received this product can review it.",
        });
    }

    const existingReview =
      await Review.findOne({
        user:
          userId,

        product:
          productId,
      })
        .select(
          "_id"
        )
        .lean();

    if (
      existingReview
    ) {
      return response
        .status(409)
        .json({
          success: false,

          message:
            "You have already reviewed this product.",
        });
    }

    const review =
      await Review.create({
        user:
          userId,

        product:
          productId,

        purchaseOrder:
          deliveredOrder._id,

        orderNumber:
          deliveredOrder
            .orderNumber,

        rating,

        title,

        comment,

        verifiedPurchase:
          true,

        status:
          "published",
      });

    const ratingSummary =
      await syncProductRating(
        productId
      );

    return response
      .status(201)
      .json({
        success: true,

        message:
          "Your review has been published.",

        data: {
          review,
          ratingSummary,
        },
      });
  } catch (error) {
    if (
      error?.code ===
      11000
    ) {
      return response
        .status(409)
        .json({
          success: false,

          message:
            "You have already reviewed this product.",
        });
    }

    console.error(
      "Create review error:",
      error
    );

    return response
      .status(500)
      .json({
        success: false,

        message:
          error?.message ||
          "Review could not be created.",
      });
  }
}

/*
 * =====================================================
 * UPDATE OWN REVIEW
 *
 * PATCH /api/reviews/:reviewId
 * =====================================================
 */

export async function updateReview(
  request,
  response
) {
  try {
    const userId =
      getUserId(
        request
      );

    const reviewId =
      normalizeText(
        request.params
          .reviewId
      );

    if (
      !validateObjectId(
        reviewId
      )
    ) {
      return response
        .status(400)
        .json({
          success: false,

          message:
            "A valid review ID is required.",
        });
    }

    const review =
      await Review.findOne({
        _id:
          reviewId,

        user:
          userId,
      });

    if (!review) {
      return response
        .status(404)
        .json({
          success: false,

          message:
            "Review could not be found.",
        });
    }

    if (
      request.body?.rating !==
      undefined
    ) {
      const rating =
        Number(
          request.body
            .rating
        );

      if (
        !Number.isInteger(
          rating
        ) ||
        rating < 1 ||
        rating > 5
      ) {
        return response
          .status(400)
          .json({
            success: false,

            message:
              "Rating must be between 1 and 5.",
          });
      }

      review.rating =
        rating;
    }

    if (
      request.body?.title !==
      undefined
    ) {
      review.title =
        normalizeText(
          request.body
            .title
        );
    }

    if (
      request.body?.comment !==
      undefined
    ) {
      const comment =
        normalizeText(
          request.body
            .comment
        );

      if (
        comment.length <
          10 ||
        comment.length >
          1500
      ) {
        return response
          .status(400)
          .json({
            success: false,

            message:
              "Review must contain between 10 and 1500 characters.",
          });
      }

      review.comment =
        comment;
    }

    await review.save();

    const ratingSummary =
      await syncProductRating(
        review.product
      );

    return response
      .status(200)
      .json({
        success: true,

        message:
          "Review updated successfully.",

        data: {
          review,
          ratingSummary,
        },
      });
  } catch (error) {
    console.error(
      "Update review error:",
      error
    );

    return response
      .status(500)
      .json({
        success: false,

        message:
          "Review could not be updated.",
      });
  }
}

/*
 * =====================================================
 * DELETE OWN REVIEW
 *
 * DELETE /api/reviews/:reviewId
 * =====================================================
 */

export async function deleteReview(
  request,
  response
) {
  try {
    const userId =
      getUserId(
        request
      );

    const reviewId =
      normalizeText(
        request.params
          .reviewId
      );

    if (
      !validateObjectId(
        reviewId
      )
    ) {
      return response
        .status(400)
        .json({
          success: false,

          message:
            "A valid review ID is required.",
        });
    }

    const review =
      await Review.findOne({
        _id:
          reviewId,

        user:
          userId,
      });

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
      review.product;

    await review.deleteOne();

    const ratingSummary =
      await syncProductRating(
        productId
      );

    return response
      .status(200)
      .json({
        success: true,

        message:
          "Review deleted successfully.",

        data: {
          reviewId,
          ratingSummary,
        },
      });
  } catch (error) {
    console.error(
      "Delete review error:",
      error
    );

    return response
      .status(500)
      .json({
        success: false,

        message:
          "Review could not be deleted.",
      });
  }
}