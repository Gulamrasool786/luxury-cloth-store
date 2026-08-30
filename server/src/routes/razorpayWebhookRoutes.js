import express from "express";

import {
  handleRazorpayWebhook,
} from "../controllers/razorpayWebhookController.js";

const router =
  express.Router();

/*
 * IMPORTANT:
 *
 * Razorpay signs the exact request bytes.
 *
 * Therefore this endpoint must use
 * express.raw() and must run before
 * global express.json().
 */
router.post(
  "/",
  express.raw({
    type:
      "application/json",

    limit:
      "1mb",
  }),
  handleRazorpayWebhook
);

export default router;