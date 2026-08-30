import express from "express";

import {
  createAddress,
  deleteAddress,
  getMyAddresses,
  setDefaultAddress,
  updateAddress,
} from "../controllers/addressController.js";

import {
  protect,
} from "../middleware/authMiddleware.js";

const router =
  express.Router();

router.use(
  protect
);

router.get(
  "/",
  getMyAddresses
);

router.post(
  "/",
  createAddress
);

router.patch(
  "/:addressId",
  updateAddress
);

router.patch(
  "/:addressId/default",
  setDefaultAddress
);

router.delete(
  "/:addressId",
  deleteAddress
);

export default router;