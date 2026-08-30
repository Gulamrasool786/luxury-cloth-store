import express from "express";

import {
  changePassword,
  getCurrentUser,
  login,
  register,
  updateCurrentUser,
} from "../controllers/authController.js";

import {
  protect,
} from "../middleware/authMiddleware.js";

const router =
  express.Router();

/*
 * =====================================================
 * PUBLIC AUTH
 * =====================================================
 */

router.post(
  "/register",
  register
);

router.post(
  "/login",
  login
);

/*
 * =====================================================
 * AUTHENTICATED ACCOUNT
 * =====================================================
 */

router.get(
  "/me",
  protect,
  getCurrentUser
);

router.patch(
  "/me",
  protect,
  updateCurrentUser
);

/*
 * =====================================================
 * PASSWORD SECURITY
 * =====================================================
 */

router.patch(
  "/password",
  protect,
  changePassword
);

export default router;