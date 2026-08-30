import {
  useEffect,
  useMemo,
  useState,
} from "react";

import {
  useNavigate,
} from "react-router-dom";

import {
  createAdminFullRefund,
  issueAdminInvoice,
  reconcileAdminRefund,
  updateAdminPaymentStatus,
} from "../../services/adminPaymentService.js";

const PAYMENT_TRANSITIONS = {
  unpaid: [
    "pending",
    "paid",
    "failed",
  ],

  pending: [
    "paid",
    "failed",
  ],

  failed: [
    "pending",
    "paid",
  ],

  paid: [
    "refunded",
  ],

  expired: [],

  refunded: [],
};

const PAYMENT_LABELS = {
  unpaid:
    "Unpaid",

  pending:
    "Pending",

  paid:
    "Paid",

  failed:
    "Failed",

  expired:
    "Expired",

  refunded:
    "Refunded",
};

const PAYMENT_BADGES = {
  unpaid:
    "bg-slate-100 text-slate-700",

  pending:
    "bg-amber-100 text-amber-800",

  paid:
    "bg-emerald-100 text-emerald-800",

  failed:
    "bg-red-100 text-red-700",

  expired:
    "bg-orange-100 text-orange-800",

  refunded:
    "bg-purple-100 text-purple-800",
};

const REFUND_BADGES = {
  none:
    "bg-slate-100 text-slate-700",

  initiating:
    "bg-blue-100 text-blue-800",

  pending:
    "bg-amber-100 text-amber-800",

  processed:
    "bg-emerald-100 text-emerald-800",

  failed:
    "bg-red-100 text-red-700",

  partial:
    "bg-violet-100 text-violet-800",

  full:
    "bg-purple-100 text-purple-800",
};

const TAX_OPTIONS = [
  {
    value:
      "none",

    label:
      "No tax",
  },

  {
    value:
      "cgst_sgst",

    label:
      "CGST + SGST",
  },

  {
    value:
      "igst",

    label:
      "IGST",
  },
];

function normalizeText(
  value
) {
  return String(
    value || ""
  ).trim();
}

function formatDateTime(
  value
) {
  if (!value) {
    return "Unavailable";
  }

  const date =
    new Date(value);

  if (
    Number.isNaN(
      date.getTime()
    )
  ) {
    return "Unavailable";
  }

  return date.toLocaleString(
    "en-IN"
  );
}

function formatMoney(
  value
) {
  const amount =
    Number(
      value || 0
    );

  return new Intl.NumberFormat(
    "en-IN",
    {
      style:
        "currency",

      currency:
        "INR",

      maximumFractionDigits:
        2,
    }
  ).format(
    Number.isFinite(
      amount
    )
      ? amount
      : 0
  );
}

function getRefundTimestamp(
  refund
) {
  const value =
    refund?.processedAt ||
    refund?.failedAt ||
    refund?.gatewayCreatedAt ||
    refund?.requestedAt ||
    refund?.createdAt;

  const timestamp =
    value
      ? new Date(
          value
        ).getTime()
      : 0;

  return Number.isFinite(
    timestamp
  )
    ? timestamp
    : 0;
}

function AdminPaymentInvoicePanel({
  order,
  onOrderUpdated,
}) {
  const navigate =
    useNavigate();

  const currentPaymentStatus =
    normalizeText(
      order?.payment
        ?.status ||
      "unpaid"
    ).toLowerCase();

  const paymentMethod =
    normalizeText(
      order?.payment
        ?.method ||
      "cod"
    ).toLowerCase();

  const isRazorpayPayment =
    paymentMethod ===
    "razorpay";

  const [
    paymentStatus,
    setPaymentStatus,
  ] = useState("");

  const [
    transactionId,
    setTransactionId,
  ] = useState(
    order?.payment
      ?.transactionId ||
    ""
  );

  const [
    paymentNote,
    setPaymentNote,
  ] = useState("");

  const [
    paymentLoading,
    setPaymentLoading,
  ] = useState(false);

  const [
    paymentMessage,
    setPaymentMessage,
  ] = useState("");

  const [
    paymentError,
    setPaymentError,
  ] = useState("");

  const [
    taxType,
    setTaxType,
  ] = useState("none");

  const [
    taxRate,
    setTaxRate,
  ] = useState("0");

  const [
    invoiceNotes,
    setInvoiceNotes,
  ] = useState(
    "Thank you for shopping with ÉLÉGANCE."
  );

  const [
    invoice,
    setInvoice,
  ] = useState(
    order?.invoice ||
    null
  );

  const [
    invoiceLoading,
    setInvoiceLoading,
  ] = useState(false);

  const [
    invoiceMessage,
    setInvoiceMessage,
  ] = useState("");

  const [
    invoiceError,
    setInvoiceError,
  ] = useState("");

  const [
    refundReason,
    setRefundReason,
  ] = useState("");

  const [
    refundLoading,
    setRefundLoading,
  ] = useState(false);

  const [
    refundError,
    setRefundError,
  ] = useState("");

  const [
    refundMessage,
    setRefundMessage,
  ] = useState("");

  const [
    reconcileLoading,
    setReconcileLoading,
  ] = useState(false);

  const [
    reconcileError,
    setReconcileError,
  ] = useState("");

  const [
    reconcileMessage,
    setReconcileMessage,
  ] = useState("");

  useEffect(() => {
    setTransactionId(
      order?.payment
        ?.transactionId ||
      ""
    );

    setInvoice(
      order?.invoice ||
      null
    );

    setPaymentStatus("");
    setPaymentNote("");
    setPaymentMessage("");
    setPaymentError("");
    setRefundMessage("");
    setRefundError("");
    setReconcileMessage("");
    setReconcileError("");
  }, [
    order,
  ]);

  const visiblePaymentStatuses =
    useMemo(() => {
      const baseStatuses =
        PAYMENT_TRANSITIONS[
          currentPaymentStatus
        ] || [];

      if (
        !isRazorpayPayment
      ) {
        return baseStatuses;
      }

      return baseStatuses.filter(
        (status) =>
          status !==
          "refunded"
      );
    }, [
      currentPaymentStatus,
      isRazorpayPayment,
    ]);

  const refunds =
    useMemo(() => {
      return Array.isArray(
        order?.refunds
      )
        ? order.refunds
        : [];
    }, [
      order?.refunds,
    ]);

  const fullRefunds =
    useMemo(() => {
      return refunds.filter(
        (refund) =>
          normalizeText(
            refund?.type
          ).toLowerCase() ===
          "full"
      );
    }, [
      refunds,
    ]);

  const latestRefund =
    useMemo(() => {
      if (
        fullRefunds.length ===
        0
      ) {
        return null;
      }

      return [
        ...fullRefunds,
      ].sort(
        (
          first,
          second
        ) =>
          getRefundTimestamp(
            second
          ) -
          getRefundTimestamp(
            first
          )
      )[0];
    }, [
      fullRefunds,
    ]);

  const activeRefund =
    useMemo(() => {
      return (
        fullRefunds.find(
          (refund) =>
            [
              "initiating",
              "pending",
            ].includes(
              normalizeText(
                refund?.status
              ).toLowerCase()
            )
        ) ||
        null
      );
    }, [
      fullRefunds,
    ]);

  const paymentRefundStatus =
    normalizeText(
      order?.payment
        ?.refundStatus ||
      "none"
    ).toLowerCase();

  const fullRefundProcessed =
    currentPaymentStatus ===
      "refunded" ||
    paymentRefundStatus ===
      "full" ||
    fullRefunds.some(
      (refund) =>
        normalizeText(
          refund?.status
        ).toLowerCase() ===
        "processed"
    );

  const canIssueFullRefund =
    isRazorpayPayment &&
    currentPaymentStatus ===
      "paid" &&
    !fullRefundProcessed &&
    !activeRefund;

  const canReconcileRefund =
    isRazorpayPayment &&
    !fullRefundProcessed &&
    /^rfnd_[A-Za-z0-9]+$/.test(
      normalizeText(
        latestRefund
          ?.refundId
      )
    );

  const invoiceIssued =
    Boolean(
      invoice
        ?.invoiceNumber
    ) &&
    invoice?.status ===
      "issued";

  const refundBadgeStatus =
    fullRefundProcessed
      ? "full"
      : normalizeText(
          activeRefund
            ?.status ||
          paymentRefundStatus ||
          "none"
        ).toLowerCase();

  async function handlePaymentUpdate(
    event
  ) {
    event.preventDefault();

    setPaymentMessage("");
    setPaymentError("");

    if (!paymentStatus) {
      setPaymentError(
        "Select the new payment status."
      );

      return;
    }

    if (
      isRazorpayPayment &&
      paymentStatus ===
        "refunded"
    ) {
      setPaymentError(
        "Use the Issue Full Refund button for Razorpay payments."
      );

      return;
    }

    if (
      paymentStatus ===
        "refunded" &&
      !paymentNote.trim()
    ) {
      setPaymentError(
        "A refund note is required."
      );

      return;
    }

    try {
      setPaymentLoading(
        true
      );

      const result =
        await updateAdminPaymentStatus(
          order.orderNumber,
          {
            status:
              paymentStatus,

            transactionId:
              transactionId.trim(),

            note:
              paymentNote.trim(),
          }
        );

      const updatedOrder =
        result?.data
          ?.order;

      setPaymentMessage(
        result?.message ||
        "Payment updated successfully."
      );

      setPaymentStatus("");
      setPaymentNote("");

      if (updatedOrder) {
        setTransactionId(
          updatedOrder
            ?.payment
            ?.transactionId ||
          ""
        );

        onOrderUpdated?.(
          updatedOrder
        );
      }
    } catch (error) {
      setPaymentError(
        error?.message ||
        "Payment could not be updated."
      );
    } finally {
      setPaymentLoading(
        false
      );
    }
  }

  async function handleFullRefund() {
    const reason =
      refundReason.trim();

    setRefundMessage("");
    setRefundError("");
    setReconcileMessage("");
    setReconcileError("");

    if (
      !isRazorpayPayment
    ) {
      setRefundError(
        "Only Razorpay payments can use this refund action."
      );

      return;
    }

    if (
      currentPaymentStatus !==
      "paid"
    ) {
      setRefundError(
        "Only a successfully paid Razorpay order can be refunded."
      );

      return;
    }

    if (
      fullRefundProcessed
    ) {
      setRefundError(
        "This payment has already been fully refunded."
      );

      return;
    }

    if (activeRefund) {
      setRefundError(
        "A refund is already being processed for this order."
      );

      return;
    }

    if (
      reason.length < 5
    ) {
      setRefundError(
        "Please provide a clear refund reason."
      );

      return;
    }

    const confirmed =
      window.confirm(
        `Issue a full Razorpay refund for order ${order.orderNumber}? This action returns the complete payment.`
      );

    if (!confirmed) {
      return;
    }

    try {
      setRefundLoading(
        true
      );

      const result =
        await createAdminFullRefund({
          orderNumber:
            order.orderNumber,

          reason,
        });

      const updatedOrder =
        result?.data
          ?.order;

      setRefundMessage(
        result?.message ||
        "Full refund submitted successfully."
      );

      setRefundReason("");

      if (updatedOrder) {
        onOrderUpdated?.(
          updatedOrder
        );
      }
    } catch (error) {
      setRefundError(
        error?.message ||
        "The full refund could not be submitted."
      );
    } finally {
      setRefundLoading(
        false
      );
    }
  }

  async function handleReconcileRefund() {
    setReconcileMessage("");
    setReconcileError("");
    setRefundMessage("");
    setRefundError("");

    if (
      !canReconcileRefund
    ) {
      setReconcileError(
        "A valid Razorpay refund ID is required before refreshing the status."
      );

      return;
    }

    try {
      setReconcileLoading(
        true
      );

      const result =
        await reconcileAdminRefund({
          orderNumber:
            order.orderNumber,
        });

      const updatedOrder =
        result?.data
          ?.order;

      setReconcileMessage(
        result?.message ||
        "Refund status refreshed successfully."
      );

      if (updatedOrder) {
        onOrderUpdated?.(
          updatedOrder
        );
      }
    } catch (error) {
      setReconcileError(
        error?.message ||
        "The refund status could not be refreshed."
      );
    } finally {
      setReconcileLoading(
        false
      );
    }
  }

  async function handleIssueInvoice() {
    setInvoiceMessage("");
    setInvoiceError("");

    const numericTaxRate =
      Number(taxRate);

    if (
      Number.isNaN(
        numericTaxRate
      ) ||
      numericTaxRate < 0 ||
      numericTaxRate > 100
    ) {
      setInvoiceError(
        "Tax rate must be between 0 and 100."
      );

      return;
    }

    try {
      setInvoiceLoading(
        true
      );

      const result =
        await issueAdminInvoice(
          order.orderNumber,
          {
            taxType,

            taxRate:
              taxType ===
              "none"
                ? 0
                : numericTaxRate,

            notes:
              invoiceNotes.trim(),
          }
        );

      const issuedInvoice =
        result?.data
          ?.invoice;

      setInvoice(
        issuedInvoice
      );

      setInvoiceMessage(
        result?.message ||
        "Invoice issued successfully."
      );

      if (issuedInvoice) {
        onOrderUpdated?.({
          ...order,

          invoice:
            issuedInvoice,
        });
      }
    } catch (error) {
      setInvoiceError(
        error?.message ||
        "Invoice could not be issued."
      );
    } finally {
      setInvoiceLoading(
        false
      );
    }
  }

  function handleViewInvoice() {
    navigate(
      `/admin/orders/${order.orderNumber}/invoice`
    );
  }

  return (
    <section className="grid gap-6 xl:grid-cols-2">
      <article className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="mb-6 flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.22em] text-slate-500">
              Payment management
            </p>

            <h2 className="mt-2 text-xl font-semibold text-slate-950">
              Payment status
            </h2>
          </div>

          <span
            className={`rounded-full px-3 py-1 text-xs font-semibold ${
              PAYMENT_BADGES[
                currentPaymentStatus
              ] ||
              PAYMENT_BADGES.unpaid
            }`}
          >
            {PAYMENT_LABELS[
              currentPaymentStatus
            ] ||
              currentPaymentStatus}
          </span>
        </div>

        <div className="mb-6 grid gap-3 rounded-xl bg-slate-50 p-4 text-sm sm:grid-cols-2">
          <div>
            <p className="text-slate-500">
              Method
            </p>

            <p className="mt-1 font-medium uppercase text-slate-900">
              {order?.payment
                ?.method ||
                "COD"}
            </p>
          </div>

          <div>
            <p className="text-slate-500">
              Paid at
            </p>

            <p className="mt-1 font-medium text-slate-900">
              {order?.payment
                ?.paidAt
                ? formatDateTime(
                    order
                      .payment
                      .paidAt
                  )
                : "Not paid"}
            </p>
          </div>

          <div className="sm:col-span-2">
            <p className="text-slate-500">
              Transaction ID
            </p>

            <p className="mt-1 break-all font-medium text-slate-900">
              {order?.payment
                ?.transactionId ||
                "Not available"}
            </p>
          </div>
        </div>

        {visiblePaymentStatuses.length >
        0 ? (
          <form
            onSubmit={
              handlePaymentUpdate
            }
            className="space-y-4"
          >
            <div>
              <label
                htmlFor="payment-status"
                className="mb-2 block text-sm font-medium text-slate-700"
              >
                New payment status
              </label>

              <select
                id="payment-status"
                value={
                  paymentStatus
                }
                onChange={(
                  event
                ) => {
                  setPaymentStatus(
                    event
                      .target
                      .value
                  );

                  setPaymentError("");
                  setPaymentMessage("");
                }}
                className="w-full rounded-xl border border-slate-300 px-4 py-3 outline-none transition focus:border-slate-950"
              >
                <option value="">
                  Select status
                </option>

                {visiblePaymentStatuses.map(
                  (status) => (
                    <option
                      key={
                        status
                      }
                      value={
                        status
                      }
                    >
                      {PAYMENT_LABELS[
                        status
                      ] ||
                        status}
                    </option>
                  )
                )}
              </select>
            </div>

            <div>
              <label
                htmlFor="transaction-id"
                className="mb-2 block text-sm font-medium text-slate-700"
              >
                Transaction ID
              </label>

              <input
                id="transaction-id"
                type="text"
                value={
                  transactionId
                }
                disabled={
                  isRazorpayPayment
                }
                onChange={(
                  event
                ) =>
                  setTransactionId(
                    event
                      .target
                      .value
                  )
                }
                placeholder="Example: COD-2026-1001"
                className="w-full rounded-xl border border-slate-300 px-4 py-3 outline-none transition focus:border-slate-950 disabled:cursor-not-allowed disabled:bg-slate-100"
              />

              {isRazorpayPayment && (
                <p className="mt-2 text-xs text-slate-500">
                  Razorpay transaction IDs are managed automatically.
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="payment-note"
                className="mb-2 block text-sm font-medium text-slate-700"
              >
                Administrative note
              </label>

              <textarea
                id="payment-note"
                rows="3"
                value={
                  paymentNote
                }
                onChange={(
                  event
                ) =>
                  setPaymentNote(
                    event
                      .target
                      .value
                  )
                }
                placeholder="Add payment details or an administrative note"
                className="w-full resize-none rounded-xl border border-slate-300 px-4 py-3 outline-none transition focus:border-slate-950"
              />
            </div>

            {paymentError && (
              <p className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">
                {paymentError}
              </p>
            )}

            {paymentMessage && (
              <p className="rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
                {paymentMessage}
              </p>
            )}

            <button
              type="submit"
              disabled={
                paymentLoading ||
                !paymentStatus
              }
              className="w-full rounded-xl bg-slate-950 px-5 py-3 font-semibold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {paymentLoading
                ? "Updating payment..."
                : "Update payment"}
            </button>
          </form>
        ) : (
          <div className="space-y-3">
            <p className="rounded-xl bg-slate-50 px-4 py-4 text-sm text-slate-600">
              {isRazorpayPayment &&
              currentPaymentStatus ===
                "paid"
                ? "No manual payment-status change is available. Use the Razorpay refund action below to return money."
                : "No further payment transitions are available."}
            </p>

            {paymentError && (
              <p className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">
                {paymentError}
              </p>
            )}

            {paymentMessage && (
              <p className="rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
                {paymentMessage}
              </p>
            )}
          </div>
        )}
      </article>

      <article className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="mb-6">
          <p className="text-xs font-semibold uppercase tracking-[0.22em] text-slate-500">
            Invoice management
          </p>

          <h2 className="mt-2 text-xl font-semibold text-slate-950">
            Professional invoice
          </h2>
        </div>

        {invoiceIssued ? (
          <div className="space-y-5">
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-5">
              <p className="text-sm text-emerald-700">
                Invoice issued
              </p>

              <p className="mt-2 break-all text-lg font-semibold text-emerald-950">
                {
                  invoice
                    .invoiceNumber
                }
              </p>

              <p className="mt-2 text-sm text-emerald-800">
                {invoice
                  .issuedAt
                  ? formatDateTime(
                      invoice
                        .issuedAt
                    )
                  : ""}
              </p>
            </div>

            {invoiceMessage && (
              <p className="rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
                {invoiceMessage}
              </p>
            )}

            {invoiceError && (
              <p className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">
                {invoiceError}
              </p>
            )}

            <button
              type="button"
              onClick={
                handleViewInvoice
              }
              className="w-full rounded-xl bg-slate-950 px-5 py-3 font-semibold text-white transition hover:bg-slate-800"
            >
              View and print invoice
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            <div>
              <label
                htmlFor="tax-type"
                className="mb-2 block text-sm font-medium text-slate-700"
              >
                Tax type
              </label>

              <select
                id="tax-type"
                value={
                  taxType
                }
                onChange={(
                  event
                ) => {
                  const value =
                    event
                      .target
                      .value;

                  setTaxType(
                    value
                  );

                  setInvoiceError("");
                  setInvoiceMessage("");

                  if (
                    value ===
                    "none"
                  ) {
                    setTaxRate(
                      "0"
                    );
                  }
                }}
                className="w-full rounded-xl border border-slate-300 px-4 py-3 outline-none transition focus:border-slate-950"
              >
                {TAX_OPTIONS.map(
                  (option) => (
                    <option
                      key={
                        option
                          .value
                      }
                      value={
                        option
                          .value
                      }
                    >
                      {
                        option
                          .label
                      }
                    </option>
                  )
                )}
              </select>
            </div>

            <div>
              <label
                htmlFor="tax-rate"
                className="mb-2 block text-sm font-medium text-slate-700"
              >
                Tax rate (%)
              </label>

              <input
                id="tax-rate"
                type="number"
                min="0"
                max="100"
                step="0.01"
                disabled={
                  taxType ===
                  "none"
                }
                value={
                  taxRate
                }
                onChange={(
                  event
                ) =>
                  setTaxRate(
                    event
                      .target
                      .value
                  )
                }
                className="w-full rounded-xl border border-slate-300 px-4 py-3 outline-none transition focus:border-slate-950 disabled:bg-slate-100"
              />
            </div>

            <div>
              <label
                htmlFor="invoice-notes"
                className="mb-2 block text-sm font-medium text-slate-700"
              >
                Invoice notes
              </label>

              <textarea
                id="invoice-notes"
                rows="4"
                value={
                  invoiceNotes
                }
                onChange={(
                  event
                ) =>
                  setInvoiceNotes(
                    event
                      .target
                      .value
                  )
                }
                className="w-full resize-none rounded-xl border border-slate-300 px-4 py-3 outline-none transition focus:border-slate-950"
              />
            </div>

            {invoiceError && (
              <p className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">
                {invoiceError}
              </p>
            )}

            {invoiceMessage && (
              <p className="rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
                {invoiceMessage}
              </p>
            )}

            <button
              type="button"
              onClick={
                handleIssueInvoice
              }
              disabled={
                invoiceLoading
              }
              className="w-full rounded-xl bg-amber-500 px-5 py-3 font-semibold text-slate-950 transition hover:bg-amber-400 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {invoiceLoading
                ? "Issuing invoice..."
                : "Issue invoice"}
            </button>
          </div>
        )}
      </article>

      {isRazorpayPayment && (
        <article className="rounded-2xl border border-red-200 bg-white p-6 shadow-sm xl:col-span-2">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.22em] text-red-600">
                Razorpay refund
              </p>

              <h2 className="mt-2 text-xl font-semibold text-slate-950">
                Full payment refund
              </h2>

              <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-600">
                Use this action to return the complete captured payment through Razorpay. Do not manually change an online payment to refunded.
              </p>
            </div>

            <span
              className={`rounded-full px-3 py-1 text-xs font-semibold ${
                REFUND_BADGES[
                  refundBadgeStatus
                ] ||
                REFUND_BADGES.none
              }`}
            >
              {fullRefundProcessed
                ? "Fully refunded"
                : refundBadgeStatus ||
                  "none"}
            </span>
          </div>

          {fullRefundProcessed ? (
            <div className="mt-5 rounded-xl border border-emerald-200 bg-emerald-50 p-5">
              <p className="font-semibold text-emerald-900">
                This payment has been fully refunded.
              </p>

              <p className="mt-2 text-sm text-emerald-800">
                Refunded amount:{" "}
                {formatMoney(
                  order?.payment
                    ?.refundedAmount ??
                  latestRefund
                    ?.amount ??
                  order?.totals
                    ?.grandTotal ??
                  0
                )}
              </p>

              {latestRefund
                ?.refundId && (
                <p className="mt-2 break-all text-sm text-emerald-800">
                  Refund ID:{" "}
                  {
                    latestRefund
                      .refundId
                  }
                </p>
              )}
            </div>
          ) : activeRefund ? (
            <div className="mt-5 rounded-xl border border-amber-200 bg-amber-50 p-5">
              <p className="font-semibold text-amber-900">
                A refund is already being processed.
              </p>

              <p className="mt-2 text-sm capitalize text-amber-800">
                Status:{" "}
                {
                  activeRefund
                    .status
                }
              </p>

              {activeRefund
                .refundId && (
                <p className="mt-2 break-all text-sm text-amber-800">
                  Refund ID:{" "}
                  {
                    activeRefund
                      .refundId
                  }
                </p>
              )}
            </div>
          ) : canIssueFullRefund ? (
            <div className="mt-5">
              {normalizeText(
                latestRefund
                  ?.status
              ).toLowerCase() ===
                "failed" && (
                <div className="mb-4 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
                  The previous refund attempt failed.
                  {latestRefund
                    ?.failureDescription
                    ? ` ${latestRefund.failureDescription}`
                    : " You may submit a new attempt."}
                </div>
              )}

              <label
                htmlFor="refund-reason"
                className="block text-sm font-medium text-slate-700"
              >
                Refund reason
              </label>

              <textarea
                id="refund-reason"
                rows="3"
                maxLength="500"
                value={
                  refundReason
                }
                onChange={(
                  event
                ) => {
                  setRefundReason(
                    event
                      .target
                      .value
                  );

                  setRefundError("");
                  setRefundMessage("");
                }}
                placeholder="Enter the reason for this full refund"
                className="mt-2 w-full resize-none rounded-xl border border-slate-300 px-4 py-3 outline-none transition focus:border-red-500 focus:ring-2 focus:ring-red-100"
              />

              <p className="mt-1 text-right text-xs text-slate-500">
                {refundReason.length}
                /500
              </p>

              {refundError && (
                <p className="mt-4 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">
                  {refundError}
                </p>
              )}

              {refundMessage && (
                <p className="mt-4 rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
                  {refundMessage}
                </p>
              )}

              <button
                type="button"
                onClick={
                  handleFullRefund
                }
                disabled={
                  refundLoading
                }
                className="mt-4 rounded-xl bg-red-600 px-5 py-3 font-semibold text-white transition hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {refundLoading
                  ? "Submitting refund..."
                  : "Issue Full Refund"}
              </button>
            </div>
          ) : (
            <div className="mt-5 rounded-xl border border-slate-200 bg-slate-50 p-5">
              <p className="text-sm text-slate-600">
                A full refund can be issued only after the Razorpay payment has been captured successfully.
              </p>

              {refundError && (
                <p className="mt-3 text-sm text-red-700">
                  {refundError}
                </p>
              )}

              {refundMessage && (
                <p className="mt-3 text-sm text-emerald-700">
                  {refundMessage}
                </p>
              )}
            </div>
          )}

          {canReconcileRefund && (
            <div className="mt-5 rounded-xl border border-blue-200 bg-blue-50 p-5">
              <p className="font-semibold text-blue-950">
                Refund status synchronization
              </p>

              <p className="mt-2 text-sm leading-6 text-blue-800">
                Refresh the final status directly from Razorpay when a webhook is delayed or missed.
              </p>

              {reconcileError && (
                <p className="mt-4 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">
                  {reconcileError}
                </p>
              )}

              {reconcileMessage && (
                <p className="mt-4 rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
                  {reconcileMessage}
                </p>
              )}

              <button
                type="button"
                onClick={
                  handleReconcileRefund
                }
                disabled={
                  reconcileLoading
                }
                className="mt-4 rounded-xl bg-blue-700 px-5 py-3 font-semibold text-white transition hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {reconcileLoading
                  ? "Refreshing refund status..."
                  : "Refresh Refund Status"}
              </button>
            </div>
          )}
        </article>
      )}
    </section>
  );
}

export default AdminPaymentInvoicePanel;