import express from "express";

import {
  listAdminReviews,
  updateAdminReviewStatus,
} from "../controllers/adminReviewController.js";

import {
  authorizeRoles,
  protect,
} from "../middleware/authMiddleware.js";

const router =
  express.Router();

/*
 * Every route below requires:
 *
 * 1. Valid JWT
 * 2. Current MongoDB user
 * 3. admin role
 */

router.use(
  protect,
  authorizeRoles(
    "admin"
  )
);

/*
 * GET
 * /api/admin/reviews
 */

router.get(
  "/",
  listAdminReviews
);

/*
 * PATCH
 * /api/admin/reviews/:reviewId/status
 */

router.patch(
  "/:reviewId/status",
  updateAdminReviewStatus
);

export default router;