import express from "express";

import {
  getFeaturedProducts,
  getProductFilterOptions,
  getProductBySlug,
  getProducts,
} from "../controllers/productController.js";

import asyncHandler from "../middleware/asyncHandler.js";

const router = express.Router();

router.get(
  "/featured",
  asyncHandler(getFeaturedProducts)
);


router.get(
  "/filter-options",
  getProductFilterOptions
);
router.get("/", asyncHandler(getProducts));

router.get(
  "/:slug",
  asyncHandler(getProductBySlug)
);

export default router;