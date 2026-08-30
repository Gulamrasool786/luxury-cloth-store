import express from "express";

import {
  addWishlistItem,
  clearMyWishlist,
  getMyWishlist,
  getWishlistCount,
  removeWishlistItem,
} from "../controllers/wishlistController.js";

import {
  protect,
} from "../middleware/authMiddleware.js";

const router =
  express.Router();

/*
 * Every wishlist operation
 * belongs to a logged-in user.
 */
router.use(protect);

/*
 * GET /api/wishlist
 */
router.get(
  "/",
  getMyWishlist
);

/*
 * GET /api/wishlist/count
 *
 * Keep this before /:productId.
 */
router.get(
  "/count",
  getWishlistCount
);

/*
 * POST /api/wishlist/:productId
 */
router.post(
  "/:productId",
  addWishlistItem
);

/*
 * DELETE /api/wishlist/:productId
 */
router.delete(
  "/:productId",
  removeWishlistItem
);

/*
 * DELETE /api/wishlist
 */
router.delete(
  "/",
  clearMyWishlist
);

export default router;