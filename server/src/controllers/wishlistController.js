import mongoose from "mongoose";

import Product from "../models/Product.js";
import WishlistItem from "../models/WishlistItem.js";

/*
 * =====================================================
 * HELPERS
 * =====================================================
 */

function getUserId(request) {
  return request.user?._id || null;
}

function normalizeId(value) {
  return String(
    value || ""
  ).trim();
}

function validateProductId(
  productId
) {
  return (
    productId &&
    mongoose.isValidObjectId(
      productId
    )
  );
}

/*
 * =====================================================
 * GET MY WISHLIST
 *
 * GET /api/wishlist
 * =====================================================
 */

export async function getMyWishlist(
  request,
  response
) {
  try {
    const userId =
      getUserId(request);

    if (!userId) {
      return response
        .status(401)
        .json({
          success: false,
          message:
            "Please sign in to view your wishlist.",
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
        : 20;

    const skip =
      (page - 1) *
      limit;

    const query = {
      user: userId,
    };

    const [
      wishlistItems,
      totalItems,
    ] = await Promise.all([
      WishlistItem.find(
        query
      )
        .sort({
          createdAt: -1,
        })
        .skip(skip)
        .limit(limit)
        .populate({
          path:
            "product",

          match: {
            status:
              "published",
          },

          /*
           * Do NOT expose unnecessary
           * admin/internal fields.
           */
          select: [
            "name",
            "slug",
            "shortDescription",
            "brand",
            "fashionCollection",
            "media",
            "pricing",
            "inventory",
            "ratings",
            "status",
            "isFeatured",
            "isNewArrival",
            "isBestSeller",
            "isLimitedEdition",
            "genders",
            "ageGroups",
            "fabrics",
            "occasions",
            "flags",
            "status",
          ].join(" "),
        })
        .lean(),

      WishlistItem.countDocuments(
        query
      ),
    ]);

    /*
     * Product may have been deleted or
     * unpublished after customer saved it.
     */
    const availableItems =
      wishlistItems.filter(
        (item) =>
          Boolean(
            item.product
          )
      );

    const totalPages =
      Math.max(
        Math.ceil(
          totalItems /
            limit
        ),
        1
      );

    return response
      .status(200)
      .json({
        success: true,

        message:
          "Wishlist loaded successfully.",

        data: {
          items:
            availableItems,

          pagination: {
            page,
            limit,
            totalItems,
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
      "Get wishlist error:",
      error
    );

    return response
      .status(500)
      .json({
        success: false,

        message:
          process.env
            .NODE_ENV ===
          "development"
            ? error.message
            : "Your wishlist could not be loaded.",
      });
  }
}

/*
 * =====================================================
 * ADD PRODUCT
 *
 * POST /api/wishlist/:productId
 * =====================================================
 */

export async function addWishlistItem(
  request,
  response
) {
  try {
    const userId =
      getUserId(request);

    const productId =
      normalizeId(
        request.params
          .productId
      );

    if (!userId) {
      return response
        .status(401)
        .json({
          success: false,
          message:
            "Please sign in to save products.",
        });
    }

    if (
      !validateProductId(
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

    /*
     * Do not allow deleted, draft,
     * or unpublished products into
     * the wishlist.
     */
    const product =
      await Product.findOne({
        _id: productId,
        status:
          "published",
      })
        .select(
          "_id name slug status"
        )
        .lean();

    if (!product) {
      return response
        .status(404)
        .json({
          success: false,
          message:
            "This product is no longer available.",
        });
    }

    /*
     * Idempotent operation:
     *
     * clicking Heart repeatedly will
     * NOT create duplicates.
     */
    const item =
      await WishlistItem
        .findOneAndUpdate(
          {
            user: userId,

            product:
              productId,
          },
          {
            $setOnInsert: {
              user:
                userId,

              product:
                productId,
            },
          },
          {
            new: true,
            upsert: true,
            setDefaultsOnInsert:
              true,
          }
        );

    return response
      .status(200)
      .json({
        success: true,

        message:
          "Product saved to your wishlist.",

        data: {
          item,
        },
      });
  } catch (error) {
    /*
     * Compound unique index protection.
     *
     * This is harmless if two identical
     * requests arrive simultaneously.
     */
    if (
      error?.code ===
      11000
    ) {
      return response
        .status(200)
        .json({
          success: true,
          message:
            "Product is already in your wishlist.",
        });
    }

    console.error(
      "Add wishlist item error:",
      error
    );

    return response
      .status(500)
      .json({
        success: false,

        message:
          process.env
            .NODE_ENV ===
          "development"
            ? error.message
            : "Product could not be added to your wishlist.",
      });
  }
}

/*
 * =====================================================
 * REMOVE ONE PRODUCT
 *
 * DELETE /api/wishlist/:productId
 * =====================================================
 */

export async function removeWishlistItem(
  request,
  response
) {
  try {
    const userId =
      getUserId(request);

    const productId =
      normalizeId(
        request.params
          .productId
      );

    if (!userId) {
      return response
        .status(401)
        .json({
          success: false,
          message:
            "Please sign in to manage your wishlist.",
        });
    }

    if (
      !validateProductId(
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

    await WishlistItem.deleteOne({
      user:
        userId,

      product:
        productId,
    });

    /*
     * Removing an already-removed product
     * is considered successful.
     */
    return response
      .status(200)
      .json({
        success: true,

        message:
          "Product removed from your wishlist.",

        data: {
          productId,
        },
      });
  } catch (error) {
    console.error(
      "Remove wishlist item error:",
      error
    );

    return response
      .status(500)
      .json({
        success: false,

        message:
          process.env
            .NODE_ENV ===
          "development"
            ? error.message
            : "Product could not be removed from your wishlist.",
      });
  }
}

/*
 * =====================================================
 * CLEAR ENTIRE WISHLIST
 *
 * DELETE /api/wishlist
 * =====================================================
 */

export async function clearMyWishlist(
  request,
  response
) {
  try {
    const userId =
      getUserId(request);

    if (!userId) {
      return response
        .status(401)
        .json({
          success: false,
          message:
            "Please sign in to manage your wishlist.",
        });
    }

    const result =
      await WishlistItem.deleteMany({
        user:
          userId,
      });

    return response
      .status(200)
      .json({
        success: true,

        message:
          "Wishlist cleared successfully.",

        data: {
          removedCount:
            result.deletedCount ||
            0,
        },
      });
  } catch (error) {
    console.error(
      "Clear wishlist error:",
      error
    );

    return response
      .status(500)
      .json({
        success: false,

        message:
          process.env
            .NODE_ENV ===
          "development"
            ? error.message
            : "Your wishlist could not be cleared.",
      });
  }
}

/*
 * =====================================================
 * WISHLIST COUNT
 *
 * GET /api/wishlist/count
 * =====================================================
 */

export async function getWishlistCount(
  request,
  response
) {
  try {
    const userId =
      getUserId(request);

    if (!userId) {
      return response
        .status(401)
        .json({
          success: false,
          message:
            "Please sign in to view your wishlist.",
        });
    }

    const count =
      await WishlistItem
        .countDocuments({
          user:
            userId,
        });

    return response
      .status(200)
      .json({
        success: true,

        data: {
          count,
        },
      });
  } catch (error) {
    console.error(
      "Wishlist count error:",
      error
    );

    return response
      .status(500)
      .json({
        success: false,
        message:
          "Wishlist count could not be loaded.",
      });
  }
}