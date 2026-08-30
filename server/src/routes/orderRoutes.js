import express from "express";

import {
  createOrder,
  cancelMyOrder,
  getMyOrderByNumber,
  listMyOrders,
  trackOrder,
} from "../controllers/orderController.js";

import {
  createRazorpayPaymentOrder,
  verifyRazorpayPayment,
} from "../controllers/razorpayPaymentController.js";

import {
  getMyInvoice,
} from "../controllers/invoiceController.js";

import {
  optionalAuth,
  protect,
} from "../middleware/authMiddleware.js";

const router =
  express.Router();

/*
 * Guest or logged-in checkout.
 */
router.post(
  "/",
  optionalAuth,
  createOrder
);

/*
 * Create or reuse a Razorpay gateway order.
 *
 * Guest access is authorised with the
 * tracking token. Logged-in access is
 * authorised through request.user.
 */
router.post(
  "/payments/razorpay/create",
  optionalAuth,
  createRazorpayPaymentOrder
);

/*
 * Verify the Razorpay signature and confirm
 * that the payment is captured.
 */
router.post(
  "/payments/razorpay/verify",
  optionalAuth,
  verifyRazorpayPayment
);

/*
 * Logged-in customer's order history.
 */
router.get(
  "/my-orders",
  protect,
  listMyOrders
);


/*
 * Logged-in customer's invoice.
 *
 * Keep this above the generic order-number
 * route.
 */
router.get(
  "/my-orders/:orderNumber/invoice",
  protect,
  getMyInvoice
);

/*
 * Logged-in customer's single order.
 */
router.get(
  "/my-orders/:orderNumber",
  protect,
  getMyOrderByNumber
);

router.patch(
  "/my-orders/:orderNumber/cancel",
  protect,
  cancelMyOrder
);
/*
 * Public guest-order tracking.
 */
router.get(
  "/track/:orderNumber",
  trackOrder
);

export default router;