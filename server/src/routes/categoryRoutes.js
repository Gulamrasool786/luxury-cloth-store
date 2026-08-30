import express from "express";
import {
  getCategories,
  getCategoryByPath,
  getCategoryTree,
} from "../controllers/categoryController.js";
import asyncHandler from "../middleware/asyncHandler.js";

const router = express.Router();

router.get("/tree", asyncHandler(getCategoryTree));
router.get("/by-path", asyncHandler(getCategoryByPath));
router.get("/", asyncHandler(getCategories));

export default router;