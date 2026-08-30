import express from "express";

import {
  getAdminOrderByNumber,
  listAdminOrders,
  updateAdminOrderStatus,
} from "../controllers/adminOrderController.js";

import {
  issueAdminInvoice,
  updateAdminPaymentStatus,
} from "../controllers/adminPaymentController.js";
import {
  getAdminInvoice,
} from "../controllers/invoiceController.js";

import {
  authorizeRoles,
  protect,
} from "../middleware/authMiddleware.js";
import {
  createAdminFullRefund,
  reconcileAdminRefund,
} from "../controllers/adminRefundController.js";

const router =
  express.Router();

router.use(
  protect,
  authorizeRoles("admin")
);

router.get(
  "/",
  listAdminOrders
);

router.get(
  "/:orderNumber/invoice",
  getAdminInvoice
);
router.post(
  "/:orderNumber/refund/reconcile",
  reconcileAdminRefund
);

router.post(
  "/:orderNumber/refund",
  createAdminFullRefund
);

router.post(
  "/:orderNumber/invoice",
  issueAdminInvoice
);
router.patch(
  "/:orderNumber/payment",
  updateAdminPaymentStatus
);

router.patch(
  "/:orderNumber/status",
  updateAdminOrderStatus
);

router.get(
  "/:orderNumber",
  getAdminOrderByNumber
);

export default router;