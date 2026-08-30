import express from "express";

import {
  createAdminProduct,
  getAdminProducts,
  getAdminProductById,
  updateAdminProduct,
} from "../controllers/adminProductController.js";

import {
  protect,
  authorizeRoles,
} from "../middleware/authMiddleware.js";

import {
  handleProductImageUpload,
} from "../middleware/uploadProductImages.js";

import requireAdminUploadKey from "../middleware/requireAdminUploadKey.js";

const router = express.Router();

/*
 * EXISTING UPLOAD-KEY TEST
 *
 * GET /api/admin/test
 */
router.get(
  "/test",
  requireAdminUploadKey,
  (request, response) => {
    return response.status(200).json({
      success: true,
      message: "Admin product upload route is ready.",
    });
  }
);

/*
 * EXISTING PRODUCT CREATION
 *
 * POST /api/admin/products
 *
 * Preserve the existing upload-key workflow.
 */
router.post(
  "/products",
  requireAdminUploadKey,
  handleProductImageUpload,
  createAdminProduct
);

/*
 * DASHBOARD PRODUCT LIST
 *
 * GET /api/admin/products
 */
router.get(
  "/products",
  protect,
  authorizeRoles("admin"),
  getAdminProducts
);

/*
 * DASHBOARD PRODUCT DETAILS
 *
 * GET /api/admin/products/:id
 *
 * Uses the MongoDB product ID, not the product slug.
 */
router.get(
  "/products/:id",
  protect,
  authorizeRoles("admin"),
  getAdminProductById
);

/*
 * DASHBOARD PRODUCT UPDATE
 *
 * PATCH /api/admin/products/:id
 *
 * Accepts JSON for product fields and existing variant edits.
 * Archiving is an update with product.status = "archived".
 * Existing images and omitted variants remain unchanged.
 */
router.patch(
  "/products/:id",
  protect,
  authorizeRoles("admin"),
  updateAdminProduct
);

export default router;