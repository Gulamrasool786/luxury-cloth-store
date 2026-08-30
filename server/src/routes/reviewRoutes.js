import express from "express";

import {
  createReview,
  deleteReview,
  getProductReviews,
  getReviewEligibility,
  updateReview,
} from "../controllers/reviewController.js";

import {
  protect,
} from "../middleware/authMiddleware.js";

const router =
  express.Router();

/*
 * PUBLIC
 */
router.get(
  "/products/:productId/reviews",
  getProductReviews
);

/*
 * CUSTOMER
 */
router.get(
  "/products/:productId/reviews/eligibility",
  protect,
  getReviewEligibility
);

router.post(
  "/products/:productId/reviews",
  protect,
  createReview
);

router.patch(
  "/reviews/:reviewId",
  protect,
  updateReview
);

router.delete(
  "/reviews/:reviewId",
  protect,
  deleteReview
);

export default router;