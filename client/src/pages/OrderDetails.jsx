import {
  AlertCircle,
  ArrowLeft,
  CalendarDays,
  Check,
  CheckCircle2,
  Circle,
  Clock3,
  CreditCard,
  LoaderCircle,
  MapPin,
  Package,
  ReceiptText,
  RotateCcw,
  Truck,
  XCircle,
} from "lucide-react";

import {
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";

import {
  Link,
  useParams,
} from "react-router-dom";

import {
  cancelMyOrder,
  getMyOrderByNumber,
} from "../services/orderService.js";

import {
  formatCurrency,
} from "../utils/currency.js";

/*
 * -------------------------------------------------------
 * ORDER DELIVERY STAGES
 * -------------------------------------------------------
 */

const ORDER_STAGES = [
  {
    key: "placed",
    label: "Order placed",
    description:
      "Your order has been received.",
  },
  {
    key: "confirmed",
    label: "Order confirmed",
    description:
      "Your order has been confirmed.",
  },
  {
    key: "processing",
    label: "Processing",
    description:
      "Your items are being prepared.",
  },
  {
    key: "shipped",
    label: "Shipped",
    description:
      "Your order is on its way.",
  },
  {
    key: "delivered",
    label: "Delivered",
    description:
      "Your order has been delivered.",
  },
];

const REFUND_POLL_INTERVAL =
  2500;

/*
 * -------------------------------------------------------
 * BASIC HELPERS
 * -------------------------------------------------------
 */

function normalizeText(
  value
) {
  return String(
    value || ""
  ).trim();
}

function formatDate(
  value
) {
  if (!value) {
    return "Date unavailable";
  }

  const date =
    new Date(value);

  if (
    Number.isNaN(
      date.getTime()
    )
  ) {
    return "Date unavailable";
  }

  return new Intl.DateTimeFormat(
    "en-IN",
    {
      dateStyle: "long",
      timeStyle: "short",
    }
  ).format(date);
}

/*
 * -------------------------------------------------------
 * ORDER STATUS
 * -------------------------------------------------------
 */

function getStatusClasses(
  status
) {
  const normalizedStatus =
    normalizeText(
      status || "placed"
    ).toLowerCase();

  const classes = {
    placed:
      "border-blue-200 bg-blue-50 text-blue-800",

    confirmed:
      "border-indigo-200 bg-indigo-50 text-indigo-800",

    processing:
      "border-amber-200 bg-amber-50 text-amber-800",

    shipped:
      "border-violet-200 bg-violet-50 text-violet-800",

    delivered:
      "border-emerald-200 bg-emerald-50 text-emerald-800",

    cancelled:
      "border-red-200 bg-red-50 text-red-800",

    returned:
      "border-orange-200 bg-orange-50 text-orange-800",
  };

  return (
    classes[
      normalizedStatus
    ] ||
    "border-neutral-200 bg-neutral-100 text-neutral-700"
  );
}

/*
 * -------------------------------------------------------
 * PAYMENT STATUS
 * -------------------------------------------------------
 */

function getPaymentStatusClasses(
  status
) {
  const normalizedStatus =
    normalizeText(
      status || "unpaid"
    ).toLowerCase();

  const classes = {
    unpaid:
      "border-neutral-200 bg-neutral-100 text-neutral-700",

    pending:
      "border-amber-200 bg-amber-50 text-amber-800",

    paid:
      "border-emerald-200 bg-emerald-50 text-emerald-800",

    failed:
      "border-red-200 bg-red-50 text-red-800",

    expired:
      "border-orange-200 bg-orange-50 text-orange-800",

    refunded:
      "border-purple-200 bg-purple-50 text-purple-800",
  };

  return (
    classes[
      normalizedStatus
    ] ||
    classes.unpaid
  );
}

/*
 * -------------------------------------------------------
 * CUSTOMER CANCELLATION
 * -------------------------------------------------------
 */

function canCustomerCancelOrder(
  order
) {
  const status =
    normalizeText(
      order?.orderStatus
    ).toLowerCase();

  return [
    "placed",
    "confirmed",
    "processing",
  ].includes(status);
}

function isPaidRazorpayOrder(
  order
) {
  const paymentMethod =
    normalizeText(
      order?.payment
        ?.method
    ).toLowerCase();

  const paymentStatus =
    normalizeText(
      order?.payment
        ?.status
    ).toLowerCase();

  return (
    paymentMethod ===
      "razorpay" &&
    paymentStatus ===
      "paid"
  );
}

/*
 * -------------------------------------------------------
 * REFUND HELPERS
 * -------------------------------------------------------
 */

function getRefundTimestamp(
  refund
) {
  const value =
    refund?.processedAt ||
    refund?.failedAt ||
    refund?.gatewayCreatedAt ||
    refund?.requestedAt ||
    refund?.createdAt;

  if (!value) {
    return 0;
  }

  const timestamp =
    new Date(
      value
    ).getTime();

  return Number.isFinite(
    timestamp
  )
    ? timestamp
    : 0;
}

function getLatestRefund(
  order
) {
  const refunds =
    Array.isArray(
      order?.refunds
    )
      ? order.refunds
      : [];

  if (
    refunds.length ===
    0
  ) {
    return null;
  }

  const fullRefunds =
    refunds.filter(
      (refund) =>
        normalizeText(
          refund?.type
        ).toLowerCase() ===
        "full"
    );

  const candidates =
    fullRefunds.length >
    0
      ? fullRefunds
      : refunds;

  return [
    ...candidates,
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
}

function getRefundInfo(
  order
) {
  const refunds =
    Array.isArray(
      order?.refunds
    )
      ? order.refunds
      : [];

  const latestRefund =
    getLatestRefund(
      order
    );

  const paymentStatus =
    normalizeText(
      order?.payment
        ?.status ||
        "unpaid"
    ).toLowerCase();

  const paymentRefundStatus =
    normalizeText(
      order?.payment
        ?.refundStatus ||
        "none"
    ).toLowerCase();

  const latestRefundStatus =
    normalizeText(
      latestRefund?.status
    ).toLowerCase();

  const latestRefundType =
    normalizeText(
      latestRefund?.type
    ).toLowerCase();

  const processedFullRefund =
    refunds.some(
      (refund) =>
        normalizeText(
          refund?.type
        ).toLowerCase() ===
          "full" &&
        normalizeText(
          refund?.status
        ).toLowerCase() ===
          "processed"
    );

  const processedAnyRefund =
    refunds.some(
      (refund) =>
        normalizeText(
          refund?.status
        ).toLowerCase() ===
        "processed"
    );

  const activeRefund =
    refunds.find(
      (refund) =>
        [
          "initiating",
          "pending",
        ].includes(
          normalizeText(
            refund?.status
          ).toLowerCase()
        )
    );

  const failedRefund =
    refunds.find(
      (refund) =>
        normalizeText(
          refund?.status
        ).toLowerCase() ===
        "failed"
    );

  const fullyRefunded =
    paymentStatus ===
      "refunded" ||
    paymentRefundStatus ===
      "full" ||
    processedFullRefund ||
    (
      latestRefundType ===
        "full" &&
      latestRefundStatus ===
        "processed"
    );

  const partiallyRefunded =
    !fullyRefunded &&
    (
      paymentRefundStatus ===
        "partial" ||
      processedAnyRefund
    );

  const pending =
    !fullyRefunded &&
    !partiallyRefunded &&
    (
      paymentRefundStatus ===
        "pending" ||
      Boolean(
        activeRefund
      )
    );

  const failed =
    !fullyRefunded &&
    !partiallyRefunded &&
    !pending &&
    (
      paymentRefundStatus ===
        "failed" ||
      Boolean(
        failedRefund
      )
    );

  let status =
    "none";

  let label =
    "No refund";

  if (fullyRefunded) {
    status =
      "full";

    label =
      "Fully refunded";
  } else if (
    partiallyRefunded
  ) {
    status =
      "partial";

    label =
      "Partially refunded";
  } else if (
    pending
  ) {
    status =
      "pending";

    label =
      "Refund processing";
  } else if (
    failed
  ) {
    status =
      "failed";

    label =
      "Refund failed";
  }

  const amount =
    Number(
      order?.payment
        ?.refundedAmount ||
      latestRefund?.amount ||
      (
        fullyRefunded
          ? order?.totals
              ?.grandTotal
          : 0
      ) ||
      0
    );

  return {
    status,
    label,

    visible:
      status !==
        "none" ||
      Boolean(
        latestRefund
      ),

    pending,

    latestRefund,

    amount:
      Number.isFinite(
        amount
      )
        ? amount
        : 0,

    requestedAt:
      latestRefund
        ?.requestedAt ||
      latestRefund
        ?.gatewayCreatedAt ||
      latestRefund
        ?.createdAt ||
      null,

    processedAt:
      latestRefund
        ?.processedAt ||
      order?.payment
        ?.refundedAt ||
      null,

    failedAt:
      latestRefund
        ?.failedAt ||
      null,

    refundId:
      normalizeText(
        latestRefund
          ?.refundId
      ),

    reference:
      normalizeText(
        latestRefund
          ?.utr ||
        latestRefund
          ?.arn ||
        latestRefund
          ?.rrn
      ),

    reason:
      normalizeText(
        latestRefund
          ?.reason
      ),

    failureCode:
      normalizeText(
        latestRefund
          ?.failureCode
      ),

    failureDescription:
      normalizeText(
        latestRefund
          ?.failureDescription
      ),
  };
}

/*
 * -------------------------------------------------------
 * DELIVERY TIMELINE
 * -------------------------------------------------------
 */

function OrderTimeline({
  status,
  updatedAt,
}) {
  const normalizedStatus =
    normalizeText(
      status || "placed"
    ).toLowerCase();

  if (
    normalizedStatus ===
    "cancelled"
  ) {
    return (
      <div className="border border-red-200 bg-red-50 p-5">
        <p className="font-semibold text-red-900">
          Order cancelled
        </p>

        <p className="mt-2 text-sm text-red-700">
          This order was
          cancelled.
        </p>

        <p className="mt-3 text-xs text-red-600">
          Last updated{" "}

          {formatDate(
            updatedAt
          )}
        </p>
      </div>
    );
  }

  if (
    normalizedStatus ===
    "returned"
  ) {
    return (
      <div className="border border-orange-200 bg-orange-50 p-5">
        <p className="font-semibold text-orange-900">
          Order returned
        </p>

        <p className="mt-2 text-sm text-orange-700">
          This order has been
          marked as returned.
        </p>

        <p className="mt-3 text-xs text-orange-700">
          Last updated{" "}

          {formatDate(
            updatedAt
          )}
        </p>
      </div>
    );
  }

  const currentStageIndex =
    ORDER_STAGES.findIndex(
      (stage) =>
        stage.key ===
        normalizedStatus
    );

  const safeCurrentIndex =
    currentStageIndex >=
    0
      ? currentStageIndex
      : 0;

  return (
    <div className="space-y-0">
      {ORDER_STAGES.map(
        (
          stage,
          index
        ) => {
          const completed =
            index <=
            safeCurrentIndex;

          const current =
            index ===
            safeCurrentIndex;

          return (
            <div
              key={
                stage.key
              }
              className="relative flex gap-4 pb-8 last:pb-0"
            >
              {index <
                ORDER_STAGES.length -
                  1 && (
                <span
                  className={`absolute left-[15px] top-8 h-[calc(100%-16px)] w-px ${
                    index <
                    safeCurrentIndex
                      ? "bg-emerald-600"
                      : "bg-neutral-200"
                  }`}
                />
              )}

              <div
                className={`relative z-10 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border ${
                  completed
                    ? "border-emerald-600 bg-emerald-600 text-white"
                    : "border-neutral-300 bg-white text-neutral-400"
                }`}
              >
                {completed ? (
                  <Check
                    size={16}
                  />
                ) : (
                  <Circle
                    size={12}
                  />
                )}
              </div>

              <div>
                <p
                  className={`font-semibold ${
                    current
                      ? "text-neutral-950"
                      : completed
                        ? "text-neutral-800"
                        : "text-neutral-400"
                  }`}
                >
                  {
                    stage.label
                  }
                </p>

                <p className="mt-1 text-sm text-neutral-500">
                  {
                    stage.description
                  }
                </p>

                {current && (
                  <p className="mt-2 text-xs font-semibold text-emerald-700">
                    Current status
                  </p>
                )}
              </div>
            </div>
          );
        }
      )}
    </div>
  );
}

/*
 * -------------------------------------------------------
 * REFUND TIMELINE
 * -------------------------------------------------------
 */

function RefundTimeline({
  refundInfo,
}) {
  if (
    !refundInfo
      ?.visible
  ) {
    return null;
  }

  const requested =
    Boolean(
      refundInfo
        .latestRefund
    );

  const processed =
    [
      "full",
      "partial",
    ].includes(
      refundInfo.status
    );

  const failed =
    refundInfo.status ===
    "failed";

  const pending =
    refundInfo.status ===
    "pending";

  const stages = [
    {
      key: "requested",

      title:
        "Refund requested",

      description:
        refundInfo
          .requestedAt
          ? formatDate(
              refundInfo
                .requestedAt
            )
          : "Refund request received.",

      completed:
        requested,

      current:
        false,

      failed:
        false,
    },

    {
      key: "processing",

      title:
        "Refund processing",

      description:
        pending
          ? "Your refund is being processed by the payment gateway."
          : failed
            ? "The payment gateway attempted to process the refund."
            : "Payment gateway processing completed.",

      completed:
        processed ||
        failed,

      current:
        pending,

      failed:
        false,
    },

    {
      key: "completed",

      title:
        failed
          ? "Refund unsuccessful"
          : "Refund completed",

      description:
        failed
          ? refundInfo
              .failureDescription ||
            "The refund could not be completed."
          : refundInfo
              .processedAt
            ? formatDate(
                refundInfo
                  .processedAt
              )
            : "Waiting for the refund to complete.",

      completed:
        processed,

      current:
        false,

      failed,
    },
  ];

  return (
    <div className="mt-8 border-t border-neutral-200 pt-7">
      <p className="text-xs font-semibold uppercase tracking-[0.2em] text-neutral-500">
        Refund timeline
      </p>

      <div className="mt-6">
        {stages.map(
          (
            stage,
            index
          ) => {
            const last =
              index ===
              stages.length -
                1;

            return (
              <div
                key={
                  stage.key
                }
                className="relative flex gap-4 pb-7 last:pb-0"
              >
                {!last && (
                  <span
                    className={`absolute left-[15px] top-8 h-[calc(100%-12px)] w-px ${
                      stage.completed
                        ? "bg-emerald-500"
                        : stage.current
                          ? "bg-amber-300"
                          : "bg-neutral-200"
                    }`}
                  />
                )}

                <div
                  className={`relative z-10 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border ${
                    stage.failed
                      ? "border-red-500 bg-red-500 text-white"
                      : stage.current
                        ? "border-amber-500 bg-amber-50 text-amber-700"
                        : stage.completed
                          ? "border-emerald-600 bg-emerald-600 text-white"
                          : "border-neutral-300 bg-white text-neutral-400"
                  }`}
                >
                  {stage.failed ? (
                    <XCircle
                      size={16}
                    />
                  ) : stage.current ? (
                    <Clock3
                      size={15}
                    />
                  ) : stage.completed ? (
                    <Check
                      size={16}
                    />
                  ) : (
                    <Circle
                      size={12}
                    />
                  )}
                </div>

                <div>
                  <p
                    className={`font-semibold ${
                      stage.failed
                        ? "text-red-800"
                        : stage.current
                          ? "text-amber-800"
                          : stage.completed
                            ? "text-neutral-900"
                            : "text-neutral-400"
                    }`}
                  >
                    {
                      stage.title
                    }
                  </p>

                  <p className="mt-1 text-sm leading-6 text-neutral-500">
                    {
                      stage.description
                    }
                  </p>

                  {stage.current && (
                    <div className="mt-2 flex items-center gap-2 text-xs font-semibold text-amber-700">
                      <LoaderCircle
                        size={13}
                        className="animate-spin"
                      />

                      Current status
                    </div>
                  )}
                </div>
              </div>
            );
          }
        )}
      </div>
    </div>
  );
}

/*
 * =======================================================
 * ORDER DETAILS
 * =======================================================
 */

function OrderDetails() {
  const {
    orderNumber,
  } = useParams();

  /*
   * -----------------------------------------------------
   * ORDER STATE
   * -----------------------------------------------------
   */

  const [
    state,
    setState,
  ] = useState({
    loading:
      true,

    error:
      "",

    order:
      null,
  });

  /*
   * -----------------------------------------------------
   * CANCELLATION STATE
   * -----------------------------------------------------
   */

  const [
    cancellation,
    setCancellation,
  ] = useState({
    open:
      false,

    reason:
      "",

    loading:
      false,

    error:
      "",

    success:
      "",
  });

  /*
   * -----------------------------------------------------
   * LOAD ORDER
   * -----------------------------------------------------
   */

  const loadOrder =
    useCallback(
      async ({
        initial =
          false,
      } = {}) => {
        if (
          initial
        ) {
          setState(
            (
              current
            ) => ({
              ...current,

              loading:
                true,

              error:
                "",
            })
          );
        }

        try {
          const order =
            await getMyOrderByNumber(
              orderNumber
            );

          setState(
            (
              current
            ) => ({
              ...current,

              loading:
                false,

              error:
                "",

              order,
            })
          );

          return order;
        } catch (
          error
        ) {
          setState(
            (
              current
            ) => ({
              ...current,

              loading:
                false,

              error:
                error
                  ?.message ||
                "Order details could not be loaded.",

              order:
                initial
                  ? null
                  : current
                      .order,
            })
          );

          return null;
        }
      },
      [
        orderNumber,
      ]
    );

  /*
   * -----------------------------------------------------
   * INITIAL LOAD
   * -----------------------------------------------------
   */

  useEffect(
    () => {
      loadOrder({
        initial:
          true,
      });
    },
    [
      loadOrder,
    ]
  );

  /*
   * -----------------------------------------------------
   * CUSTOMER CANCELLATION
   * -----------------------------------------------------
   */
  function beginCancellation() {
  if (
    !canCustomerCancelOrder(
      state.order
    )
  ) {
    return;
  }

  setCancellation({
    open: true,
    reason: "",
    loading: false,
    error: "",
    success: "",
  });
}
  function closeCancellation() {
    if (
      cancellation
        .loading
    ) {
      return;
    }

    setCancellation(
      (
        current
      ) => ({
        ...current,

        open:
          false,

        reason:
          "",

        error:
          "",
      })
    );
  }

  function handleCancellationReasonChange(
    event
  ) {
    setCancellation(
      (
        current
      ) => ({
        ...current,

        reason:
          event.target
            .value,

        error:
          "",

        success:
          "",
      })
    );
  }

  async function handleCancelOrder() {
  if (
    cancellation.loading ||
    !state.order
  ) {
    return;
  }

  const reason =
    normalizeText(
      cancellation.reason
    );

  /*
   * -----------------------------------------
   * VALIDATE REASON
   * -----------------------------------------
   */

  if (
    reason.length < 5
  ) {
    setCancellation(
      (current) => ({
        ...current,

        error:
          "Please provide a cancellation reason of at least 5 characters.",

        success: "",
      })
    );

    return;
  }

  if (
    reason.length > 500
  ) {
    setCancellation(
      (current) => ({
        ...current,

        error:
          "Cancellation reason cannot exceed 500 characters.",

        success: "",
      })
    );

    return;
  }

  /*
   * -----------------------------------------
   * CHECK ORDER STATUS
   * -----------------------------------------
   */

  if (
    !canCustomerCancelOrder(
      state.order
    )
  ) {
    setCancellation(
      (current) => ({
        ...current,

        error:
          "This order can no longer be cancelled.",

        success: "",
      })
    );

    return;
  }

  /*
   * IMPORTANT:
   *
   * Do NOT block paid Razorpay orders here.
   *
   * Backend now handles:
   *
   * paid Razorpay
   *      ↓
   * cancellation
   *      ↓
   * stock restoration
   *      ↓
   * secure full refund
   */

  const confirmed =
    window.confirm(
      `Are you sure you want to cancel order ${state.order.orderNumber}?`
    );

  if (!confirmed) {
    return;
  }

  try {
    /*
     * -----------------------------------------
     * START LOADING
     * -----------------------------------------
     */

    setCancellation(
      (current) => ({
        ...current,

        loading: true,

        error: "",

        success: "",
      })
    );

    /*
     * -----------------------------------------
     * CALL BACKEND
     * -----------------------------------------
     */

    const result =
      await cancelMyOrder({
        orderNumber:
          state.order
            .orderNumber,

        reason,
      });

    /*
     * Backend returns:
     *
     * {
     *   success,
     *   message,
     *   data: {
     *     order,
     *     refund,
     *     refundWarning
     *   }
     * }
     */

    const updatedOrder =
      result?.data?.order;

    if (!updatedOrder) {
      throw new Error(
        "The server did not return the updated order."
      );
    }

    /*
     * -----------------------------------------
     * UPDATE UI IMMEDIATELY
     * -----------------------------------------
     */

    setState(
      (current) => ({
        ...current,

        error: "",

        order:
          updatedOrder,
      })
    );

    /*
     * -----------------------------------------
     * SUCCESS MESSAGE
     * -----------------------------------------
     */

    setCancellation({
      open: false,

      reason: "",

      loading: false,

      error: "",

      success:
        result?.message ||
        "Order cancelled successfully.",
    });

    /*
     * -----------------------------------------
     * REFRESH FROM SERVER
     * -----------------------------------------
     */

    window.setTimeout(
      () => {
        loadOrder();
      },
      500
    );
  } catch (error) {
    console.error(
      "Customer cancellation failed:",
      error
    );

    setCancellation(
      (current) => ({
        ...current,

        loading: false,

        error:
          error?.message ||
          "The order could not be cancelled.",

        success: "",
      })
    );
  }
}


  /*
   * -----------------------------------------------------
   * TOTAL QUANTITY
   * -----------------------------------------------------
   */

  const totalQuantity =
    useMemo(
      () => {
        const items =
          state.order
            ?.orderItems;

        if (
          !Array.isArray(
            items
          )
        ) {
          return 0;
        }

        return items.reduce(
          (
            total,
            item
          ) =>
            total +
            Number(
              item
                ?.quantity ||
              0
            ),
          0
        );
      },
      [
        state.order,
      ]
    );

  /*
   * -----------------------------------------------------
   * REFUND STATE
   * -----------------------------------------------------
   */

  const refundInfo =
    useMemo(
      () =>
        getRefundInfo(
          state.order
        ),
      [
        state.order,
      ]
    );

  /*
   * -----------------------------------------------------
   * AUTOMATIC REFUND REFRESH
   * -----------------------------------------------------
   */

  useEffect(
    () => {
      if (
        !refundInfo
          .pending ||
        !orderNumber
      ) {
        return;
      }

      let cancelled =
        false;

      let requestInFlight =
        false;

      async function refreshRefundStatus() {
        if (
          cancelled ||
          requestInFlight
        ) {
          return;
        }

        if (
          document
            .visibilityState !==
          "visible"
        ) {
          return;
        }

        requestInFlight =
          true;

        try {
          const updatedOrder =
            await getMyOrderByNumber(
              orderNumber
            );

          if (
            cancelled ||
            !updatedOrder
          ) {
            return;
          }

          setState(
            (
              current
            ) => ({
              ...current,

              error:
                "",

              order:
                updatedOrder,
            })
          );
        } catch (
          error
        ) {
          if (
            !cancelled
          ) {
            console.error(
              "Customer refund status refresh failed:",
              error
            );
          }
        } finally {
          requestInFlight =
            false;
        }
      }

      refreshRefundStatus();

      const intervalId =
        window.setInterval(
          refreshRefundStatus,
          REFUND_POLL_INTERVAL
        );

      return () => {
        cancelled =
          true;

        window.clearInterval(
          intervalId
        );
      };
    },
    [
      refundInfo
        .pending,
      orderNumber,
    ]
  );

  /*
   * -----------------------------------------------------
   * REFRESH WHEN TAB BECOMES ACTIVE
   * -----------------------------------------------------
   */

  useEffect(
    () => {
      if (
        !refundInfo
          .pending
      ) {
        return;
      }

      let cancelled =
        false;

      async function handleVisibilityChange() {
        if (
          document
            .visibilityState !==
          "visible"
        ) {
          return;
        }

        try {
          const updatedOrder =
            await getMyOrderByNumber(
              orderNumber
            );

          if (
            cancelled ||
            !updatedOrder
          ) {
            return;
          }

          setState(
            (
              current
            ) => ({
              ...current,

              error:
                "",

              order:
                updatedOrder,
            })
          );
        } catch (
          error
        ) {
          console.error(
            "Refund visibility refresh failed:",
            error
          );
        }
      }

      document.addEventListener(
        "visibilitychange",
        handleVisibilityChange
      );

      return () => {
        cancelled =
          true;

        document.removeEventListener(
          "visibilitychange",
          handleVisibilityChange
        );
      };
    },
    [
      refundInfo
        .pending,
      orderNumber,
    ]
  );

  /*
   * -----------------------------------------------------
   * LOADING
   * -----------------------------------------------------
   */

  if (
    state.loading
  ) {
    return (
      <main className="flex min-h-[70vh] items-center justify-center bg-stone-50 px-5">
        <div className="flex items-center gap-3 text-neutral-600">
          <LoaderCircle
            className="animate-spin"
          />

          Loading order details...
        </div>
      </main>
    );
  }

  /*
   * -----------------------------------------------------
   * ERROR
   * -----------------------------------------------------
   */

  if (
    state.error ||
    !state.order
  ) {
    return (
      <main className="min-h-[70vh] bg-stone-50 px-5 py-16">
        <section className="mx-auto max-w-xl border border-red-200 bg-white p-8 text-center">
          <AlertCircle
            size={42}
            className="mx-auto text-red-700"
          />

          <h1 className="mt-5 font-serif text-3xl">
            Order could not be
            loaded
          </h1>

          <p className="mt-4 text-sm leading-6 text-red-700">
            {
              state.error
            }
          </p>

          <Link
            to="/account/orders"
            className="mt-7 inline-flex items-center gap-2 bg-neutral-950 px-6 py-3 text-sm font-semibold text-white"
          >
            <ArrowLeft
              size={17}
            />

            Return to My Orders
          </Link>
        </section>
      </main>
    );
  }

  /*
   * -----------------------------------------------------
   * ORDER DATA
   * -----------------------------------------------------
   */

  const order =
    state.order;

  const items =
    Array.isArray(
      order.orderItems
    )
      ? order.orderItems
      : [];

  const shipping =
    order.shippingAddress ||
    {};

  const payment =
    order.payment ||
    {};

  const totals =
    order.totals ||
    {};

  const invoice =
    order.invoice ||
    null;

  const paymentStatus =
    normalizeText(
      payment.status ||
        "unpaid"
    ).toLowerCase();

  const paymentMethod =
    normalizeText(
      payment.method ||
        "cod"
    ).toLowerCase();

  const orderStatus =
    normalizeText(
      order.orderStatus ||
        "placed"
    ).toLowerCase();

  const canCancel =
    canCustomerCancelOrder(
      order
    );

  const paidRazorpay =
    isPaidRazorpayOrder(
      order
    );

  const isCancelledOrder =
    orderStatus ===
    "cancelled";

  const cancellationReason =
    normalizeText(
      order
        ?.cancellation
        ?.reason
    );

  const cancelledAt =
    order
      ?.cancellation
      ?.cancelledAt ||
    order
      ?.cancelledAt ||
    null;

  /*
   * =====================================================
   * PAGE
   * =====================================================
   */
return (
  <main className="min-h-screen bg-stone-50 px-5 py-12 sm:px-8 lg:py-16">
    <div className="mx-auto max-w-6xl">
      {/* BACK */}

      <Link
        to="/account/orders"
        className="inline-flex items-center gap-2 text-sm font-semibold text-neutral-600 transition hover:text-amber-700"
      >
        <ArrowLeft
          size={17}
        />

        Back to My Orders
      </Link>

      {/* HEADER */}

      <header className="mt-8 border-b border-neutral-200 pb-8">
        <p className="text-xs font-semibold tracking-[0.3em] text-amber-700">
          ORDER DETAILS
        </p>

        <div className="mt-4 flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
          <div>
            <h1 className="font-serif text-4xl text-neutral-950 sm:text-5xl">
              {
                order.orderNumber
              }
            </h1>

            <div className="mt-4 flex flex-wrap gap-5 text-sm text-neutral-600">
              <span className="flex items-center gap-2">
                <CalendarDays
                  size={17}
                />

                {formatDate(
                  order.placedAt ||
                  order.createdAt
                )}
              </span>

              <span className="flex items-center gap-2">
                <Package
                  size={17}
                />

                {
                  totalQuantity
                }{" "}

                {totalQuantity ===
                1
                  ? "item"
                  : "items"}
              </span>
            </div>
          </div>

          <span
            className={`w-fit border px-4 py-3 text-xs font-bold uppercase tracking-wider ${getStatusClasses(
              order.orderStatus
            )}`}
          >
            {
              order.orderStatus ||
              "placed"
            }
          </span>
        </div>
      </header>

      {/* CANCELLATION SUCCESS */}

      {cancellation
        .success && (
        <div className="mt-8 flex items-start gap-3 border border-emerald-200 bg-emerald-50 p-5 text-emerald-800">
          <CheckCircle2
            size={20}
            className="mt-0.5 shrink-0"
          />

          <div className="min-w-0 flex-1">
            <p className="font-semibold">
              {
                cancellation
                  .success
              }
            </p>

            <p className="mt-1 text-sm text-emerald-700">
              The order status
              and inventory have
              been updated.
            </p>
          </div>

          <button
            type="button"
            onClick={() =>
              setCancellation(
                (
                  current
                ) => ({
                  ...current,

                  success:
                    "",
                })
              )
            }
            className="shrink-0 text-emerald-700 transition hover:text-emerald-950"
            aria-label="Dismiss cancellation message"
          >
            <XCircle
              size={18}
            />
          </button>
        </div>
      )}

      {/* MAIN GRID */}

      <div className="mt-10 grid gap-8 lg:grid-cols-[1fr_360px]">
        {/* LEFT COLUMN */}

        <div className="space-y-8">
          {/* ITEMS */}

          <section className="border border-neutral-200 bg-white p-6 sm:p-8">
            <div className="flex items-center gap-3">
              <Package className="text-amber-700" />

              <h2 className="font-serif text-2xl">
                Ordered items
              </h2>
            </div>

            <div className="mt-6 divide-y divide-neutral-200">
              {items.map(
                (
                  item,
                  index
                ) => (
                  <article
                    key={
                      item._id ||
                      `${item.variant}-${index}`
                    }
                    className="grid gap-5 py-6 first:pt-0 sm:grid-cols-[100px_1fr_auto]"
                  >
                    <div className="aspect-[3/4] overflow-hidden bg-neutral-100">
                      {item.image ? (
                        <img
                          src={
                            item.image
                          }
                          alt={
                            item.productName ||
                            "Product"
                          }
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="flex h-full items-center justify-center">
                          <Package className="text-neutral-300" />
                        </div>
                      )}
                    </div>

                    <div>
                      <h3 className="font-semibold text-neutral-950">
                        {
                          item.productName ||
                          "Product"
                        }
                      </h3>

                      <p className="mt-2 text-xs text-neutral-500">
                        SKU:{" "}

                        {item.sku ||
                          "Unavailable"}
                      </p>

                      <p className="mt-3 text-sm text-neutral-600">
                        {item.color
                          ?.name ||
                          "Colour"}

                        {" · "}

                        Size{" "}

                        {item.size ||
                          "—"}
                      </p>

                      <p className="mt-2 text-sm text-neutral-600">
                        Quantity:{" "}

                        {
                          item.quantity
                        }
                      </p>

                      <p className="mt-2 text-sm text-neutral-600">
                        Unit price:{" "}

                        {formatCurrency(
                          item.unitPrice ||
                          0
                        )}
                      </p>
                    </div>

                    <div className="sm:text-right">
                      <p className="text-sm text-neutral-500">
                        Line total
                      </p>

                      <p className="mt-2 text-lg font-bold">
                        {formatCurrency(
                          item.lineTotal ||
                          0
                        )}
                      </p>
                    </div>
                  </article>
                )
              )}
            </div>
          </section>

          {/* DELIVERY PROGRESS */}

          <section className="border border-neutral-200 bg-white p-6 sm:p-8">
            <div className="flex items-center gap-3">
              <Truck className="text-amber-700" />

              <h2 className="font-serif text-2xl">
                Delivery progress
              </h2>
            </div>

            <div className="mt-8 max-w-xl">
              <OrderTimeline
                status={
                  order.orderStatus
                }
                updatedAt={
                  order.updatedAt ||
                  order.createdAt
                }
              />
            </div>
          </section>

          {/* CANCELLATION DETAILS */}

          {isCancelledOrder && (
            <section className="border border-red-200 bg-red-50 p-6 sm:p-8">
              <div className="flex items-start gap-3">
                <XCircle
                  size={22}
                  className="mt-0.5 shrink-0 text-red-700"
                />

                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.2em] text-red-600">
                    Cancellation
                  </p>

                  <h2 className="mt-2 font-serif text-2xl text-red-950">
                    This order was
                    cancelled
                  </h2>

                  {cancellationReason && (
                    <p className="mt-4 text-sm leading-6 text-red-800">
                      <span className="font-semibold">
                        Reason:
                      </span>{" "}

                      {
                        cancellationReason
                      }
                    </p>
                  )}

                  {cancelledAt && (
                    <p className="mt-2 text-xs text-red-700">
                      Cancelled{" "}

                      {formatDate(
                        cancelledAt
                      )}
                    </p>
                  )}

                  {order
                    ?.cancellation
                    ?.stockRestored && (
                    <p className="mt-3 text-xs font-medium text-red-700">
                      Reserved
                      inventory was
                      returned to
                      stock.
                    </p>
                  )}
                </div>
              </div>
            </section>
          )}

          {/* REFUND */}

          {refundInfo.visible && (
            <section className="border border-neutral-200 bg-white p-6 sm:p-8">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="flex items-center gap-3">
                  {refundInfo
                    .status ===
                  "full" ? (
                    <CheckCircle2 className="text-emerald-700" />
                  ) : refundInfo
                      .status ===
                    "failed" ? (
                    <XCircle className="text-red-700" />
                  ) : refundInfo
                      .status ===
                    "pending" ? (
                    <Clock3 className="text-amber-700" />
                  ) : (
                    <RotateCcw className="text-violet-700" />
                  )}

                  <div>
                    <p className="text-xs font-semibold uppercase tracking-[0.2em] text-neutral-500">
                      Payment refund
                    </p>

                    <h2 className="mt-1 font-serif text-2xl">
                      {
                        refundInfo
                          .label
                      }
                    </h2>
                  </div>
                </div>

                {refundInfo
                  .amount >
                  0 && (
                  <p className="text-xl font-bold">
                    {formatCurrency(
                      refundInfo
                        .amount
                    )}
                  </p>
                )}
              </div>

              {/* FULL REFUND */}

              {refundInfo
                .status ===
                "full" && (
                <div className="mt-6 border border-emerald-200 bg-emerald-50 p-5">
                  <div className="flex gap-3">
                    <CheckCircle2
                      size={21}
                      className="shrink-0 text-emerald-700"
                    />

                    <div>
                      <p className="font-semibold text-emerald-900">
                        Your payment
                        has been fully
                        refunded.
                      </p>

                      <p className="mt-2 text-sm leading-6 text-emerald-800">
                        The payment
                        gateway has
                        successfully
                        completed the
                        refund for
                        this order.
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {/* PARTIAL REFUND */}

              {refundInfo
                .status ===
                "partial" && (
                <div className="mt-6 border border-violet-200 bg-violet-50 p-5">
                  <div className="flex gap-3">
                    <RotateCcw
                      size={21}
                      className="shrink-0 text-violet-700"
                    />

                    <div>
                      <p className="font-semibold text-violet-900">
                        Part of your
                        payment has
                        been refunded.
                      </p>

                      <p className="mt-2 text-sm leading-6 text-violet-800">
                        The refund
                        information
                        below shows
                        the latest
                        refund
                        processed for
                        this order.
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {/* PENDING REFUND */}

              {refundInfo
                .status ===
                "pending" && (
                <div className="mt-6 border border-amber-200 bg-amber-50 p-5">
                  <div className="flex gap-3">
                    <LoaderCircle
                      size={20}
                      className="shrink-0 animate-spin text-amber-700"
                    />

                    <div>
                      <p className="font-semibold text-amber-900">
                        Your refund
                        is being
                        processed.
                      </p>

                      <p className="mt-2 text-sm leading-6 text-amber-800">
                        The refund
                        request has
                        been
                        submitted.
                        This page
                        will update
                        automatically
                        when its
                        status
                        changes.
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {/* FAILED REFUND */}

              {refundInfo
                .status ===
                "failed" && (
                <div className="mt-6 border border-red-200 bg-red-50 p-5">
                  <div className="flex gap-3">
                    <XCircle
                      size={21}
                      className="shrink-0 text-red-700"
                    />

                    <div>
                      <p className="font-semibold text-red-900">
                        The refund
                        could not be
                        completed.
                      </p>

                      <p className="mt-2 text-sm leading-6 text-red-700">
                        {refundInfo
                          .failureDescription ||
                          "Please contact customer support if you need assistance."}
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {/* REFUND DETAILS */}

              <dl className="mt-7 grid gap-5 border-t border-neutral-200 pt-6 text-sm sm:grid-cols-2">
                <div>
                  <dt className="text-neutral-500">
                    Refund status
                  </dt>

                  <dd className="mt-1 font-semibold">
                    {
                      refundInfo
                        .label
                    }
                  </dd>
                </div>

                {refundInfo
                  .amount >
                  0 && (
                  <div>
                    <dt className="text-neutral-500">
                      Refund amount
                    </dt>

                    <dd className="mt-1 font-semibold">
                      {formatCurrency(
                        refundInfo
                          .amount
                      )}
                    </dd>
                  </div>
                )}

                {refundInfo
                  .requestedAt && (
                  <div>
                    <dt className="text-neutral-500">
                      Requested
                    </dt>

                    <dd className="mt-1 font-medium">
                      {formatDate(
                        refundInfo
                          .requestedAt
                      )}
                    </dd>
                  </div>
                )}

                {refundInfo
                  .processedAt && (
                  <div>
                    <dt className="text-neutral-500">
                      Processed
                    </dt>

                    <dd className="mt-1 font-medium">
                      {formatDate(
                        refundInfo
                          .processedAt
                      )}
                    </dd>
                  </div>
                )}

                {refundInfo
                  .failedAt && (
                  <div>
                    <dt className="text-neutral-500">
                      Failed at
                    </dt>

                    <dd className="mt-1 font-medium">
                      {formatDate(
                        refundInfo
                          .failedAt
                      )}
                    </dd>
                  </div>
                )}

                {refundInfo
                  .refundId && (
                  <div>
                    <dt className="text-neutral-500">
                      Refund ID
                    </dt>

                    <dd className="mt-1 break-all font-medium">
                      {
                        refundInfo
                          .refundId
                      }
                    </dd>
                  </div>
                )}

                {refundInfo
                  .reference && (
                  <div>
                    <dt className="text-neutral-500">
                      Bank reference
                    </dt>

                    <dd className="mt-1 break-all font-medium">
                      {
                        refundInfo
                          .reference
                      }
                    </dd>
                  </div>
                )}

                {refundInfo
                  .failureCode && (
                  <div>
                    <dt className="text-neutral-500">
                      Failure code
                    </dt>

                    <dd className="mt-1 break-all font-medium text-red-700">
                      {
                        refundInfo
                          .failureCode
                      }
                    </dd>
                  </div>
                )}

                {refundInfo
                  .reason && (
                  <div className="sm:col-span-2">
                    <dt className="text-neutral-500">
                      Refund reason
                    </dt>

                    <dd className="mt-1 font-medium leading-6">
                      {
                        refundInfo
                          .reason
                      }
                    </dd>
                  </div>
                )}
              </dl>

              <RefundTimeline
                refundInfo={
                  refundInfo
                }
              />
            </section>
          )}

          {/* CUSTOMER NOTE */}

          {order
            .customerNote && (
            <section className="border border-neutral-200 bg-white p-6 sm:p-8">
              <h2 className="font-serif text-2xl">
                Delivery note
              </h2>

              <p className="mt-4 leading-7 text-neutral-600">
                {
                  order
                    .customerNote
                }
              </p>
            </section>
          )}
        </div>

        {/* RIGHT COLUMN */}

        <aside className="space-y-6">

          {/* ORDER ACTIONS */}

          {canCancel && (
            <section className="border border-neutral-200 bg-white p-6">
              <div className="flex items-center gap-3">
                <XCircle className="text-red-700" />

                <h2 className="font-serif text-xl">
                  Order actions
                </h2>
              </div>

              {cancellation.open ? (
                /*
                 * -----------------------------------------
                 * CANCELLATION FORM
                 * -----------------------------------------
                 */
                <div className="mt-5 border border-red-200 bg-red-50 p-4">
                  <p className="text-sm font-semibold text-red-900">
                    Cancel this order?
                  </p>

                  <p className="mt-2 text-xs leading-5 text-red-700">
                    Cancellation is available while
                    the order is placed, confirmed,
                    or processing.
                  </p>

                  {/* RAZORPAY REFUND NOTICE */}

                  {paidRazorpay && (
                    <div className="mt-4 border border-amber-200 bg-amber-50 p-3">
                      <p className="text-xs font-semibold text-amber-900">
                        Razorpay refund
                      </p>

                      <p className="mt-1 text-xs leading-5 text-amber-800">
                        This order has already been
                        paid online. Cancelling it
                        will also start the secure
                        full-refund process
                        automatically.
                      </p>
                    </div>
                  )}

                  {/* CANCELLATION REASON */}

                  <label className="mt-4 block">
                    <span className="text-xs font-semibold uppercase tracking-wider text-red-800">
                      Cancellation reason
                    </span>

                    <textarea
                      value={
                        cancellation
                          .reason
                      }
                      onChange={
                        handleCancellationReasonChange
                      }
                      disabled={
                        cancellation
                          .loading
                      }
                      rows={4}
                      maxLength={500}
                      placeholder="For example: I ordered the wrong size."
                      className="mt-2 w-full resize-none border border-red-200 bg-white p-3 text-sm outline-none transition focus:border-red-500 disabled:cursor-not-allowed disabled:bg-neutral-100"
                    />

                    <p className="mt-1 text-right text-[11px] text-red-600">
                      {
                        cancellation
                          .reason
                          .length
                      }
                      /500
                    </p>
                  </label>

                  {/* CANCELLATION ERROR */}

                  {cancellation
                    .error && (
                    <div className="mt-3 flex items-start gap-2 text-xs text-red-800">
                      <AlertCircle
                        size={15}
                        className="mt-0.5 shrink-0"
                      />

                      <p>
                        {
                          cancellation
                            .error
                        }
                      </p>
                    </div>
                  )}

                  {/* CANCELLATION BUTTONS */}

                  <div className="mt-4 grid gap-2">
                    <button
                      type="button"
                      onClick={
                        closeCancellation
                      }
                      disabled={
                        cancellation
                          .loading
                      }
                      className="border border-neutral-300 bg-white px-4 py-2.5 text-xs font-semibold text-neutral-700 transition hover:border-neutral-500 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      Keep order
                    </button>

                    <button
                      type="button"
                      onClick={
                        handleCancelOrder
                      }
                      disabled={
                        cancellation
                          .loading
                      }
                      className="inline-flex items-center justify-center gap-2 bg-red-700 px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-red-800 disabled:cursor-not-allowed disabled:bg-red-300"
                    >
                      {cancellation
                        .loading ? (
                        <>
                          <LoaderCircle
                            size={15}
                            className="animate-spin"
                          />

                          Cancelling...
                        </>
                      ) : (
                        <>
                          <XCircle
                            size={15}
                          />

                          Confirm cancellation
                        </>
                      )}
                    </button>
                  </div>
                </div>
              ) : (
                /*
                 * -----------------------------------------
                 * INITIAL CANCEL ORDER BUTTON
                 * -----------------------------------------
                 */
                <div className="mt-5">
                  <p className="text-sm leading-6 text-neutral-600">
                    You can cancel this order before
                    it is shipped.
                  </p>

                  {/* PAID RAZORPAY INFORMATION */}

                  {paidRazorpay && (
                    <div className="mt-4 border border-amber-200 bg-amber-50 p-4">
                      <p className="text-sm font-semibold text-amber-900">
                        Paid online with Razorpay
                      </p>

                      <p className="mt-2 text-xs leading-5 text-amber-800">
                        Cancelling this order will
                        also start a full Razorpay
                        refund automatically.
                      </p>
                    </div>
                  )}

                  {/* CANCEL ORDER BUTTON */}

                  <button
                    type="button"
                    onClick={
                      beginCancellation
                    }
                    className="mt-4 inline-flex w-full items-center justify-center gap-2 border border-red-200 bg-white px-5 py-3 text-sm font-semibold text-red-700 transition hover:border-red-400 hover:bg-red-50"
                  >
                    <XCircle
                      size={17}
                    />

                    Cancel order
                  </button>
                </div>
              )}
            </section>
          )}

          {/* DELIVERY ADDRESS */}

          <section className="border border-neutral-200 bg-white p-6">
            <div className="flex items-center gap-3">
              <MapPin className="text-amber-700" />

              <h2 className="font-serif text-xl">
                Delivery address
              </h2>
            </div>

            <div className="mt-5 space-y-1 text-sm leading-6 text-neutral-600">
              <p className="font-semibold text-neutral-950">
                {
                  shipping
                    .fullName
                }
              </p>

              <p>
                {
                  shipping
                    .addressLine1
                }
              </p>

              {shipping
                .addressLine2 && (
                <p>
                  {
                    shipping
                      .addressLine2
                  }
                </p>
              )}

              <p>
                {
                  shipping.city
                }

                {shipping.city &&
                shipping.state
                  ? ", "
                  : ""}

                {
                  shipping.state
                }{" "}

                {
                  shipping
                    .postalCode
                }
              </p>

              <p>
                {
                  shipping
                    .country
                }
              </p>

              {shipping.phone && (
                <p className="pt-3">
                  {
                    shipping.phone
                  }
                </p>
              )}

              {shipping.email && (
                <p>
                  {
                    shipping.email
                  }
                </p>
              )}
            </div>
          </section>

          {/* PAYMENT */}

          <section className="border border-neutral-200 bg-white p-6">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <CreditCard className="text-amber-700" />

                <h2 className="font-serif text-xl">
                  Payment
                </h2>
              </div>

              <span
                className={`border px-2.5 py-1 text-[10px] font-bold uppercase ${getPaymentStatusClasses(
                  paymentStatus
                )}`}
              >
                {
                  paymentStatus
                }
              </span>
            </div>

            <dl className="mt-6 space-y-4 text-sm">
              <div className="flex justify-between gap-4">
                <dt className="text-neutral-500">
                  Method
                </dt>

                <dd className="font-medium capitalize">
                  {
                    paymentMethod
                  }
                </dd>
              </div>

              <div className="flex justify-between gap-4">
                <dt className="text-neutral-500">
                  Status
                </dt>

                <dd
                  className={`font-semibold capitalize ${
                    paymentStatus ===
                    "refunded"
                      ? "text-purple-700"
                      : paymentStatus ===
                          "paid"
                        ? "text-emerald-700"
                        : paymentStatus ===
                            "failed"
                          ? "text-red-700"
                          : paymentStatus ===
                              "pending"
                            ? "text-amber-700"
                            : "text-neutral-800"
                  }`}
                >
                  {
                    paymentStatus
                  }
                </dd>
              </div>

              {payment
                .paidAt && (
                <div className="flex justify-between gap-4">
                  <dt className="text-neutral-500">
                    Paid on
                  </dt>

                  <dd className="text-right font-medium">
                    {formatDate(
                      payment
                        .paidAt
                    )}
                  </dd>
                </div>
              )}

              {(payment
                .razorpayPaymentId ||
                payment
                  .transactionId) && (
                <div className="border-t border-neutral-200 pt-4">
                  <dt className="text-neutral-500">
                    Payment ID
                  </dt>

                  <dd className="mt-1 break-all font-medium">
                    {payment
                      .razorpayPaymentId ||
                      payment
                        .transactionId}
                  </dd>
                </div>
              )}

              {payment
                .razorpayOrderId && (
                <div>
                  <dt className="text-neutral-500">
                    Razorpay order ID
                  </dt>

                  <dd className="mt-1 break-all font-medium">
                    {
                      payment
                        .razorpayOrderId
                    }
                  </dd>
                </div>
              )}

              {refundInfo.visible && (
                <>
                  <div className="border-t border-neutral-200 pt-4">
                    <div className="flex justify-between gap-4">
                      <dt className="text-neutral-500">
                        Refund
                      </dt>

                      <dd className="text-right font-semibold">
                        {
                          refundInfo
                            .label
                        }
                      </dd>
                    </div>
                  </div>

                  {refundInfo
                    .amount >
                    0 && (
                    <div className="flex justify-between gap-4">
                      <dt className="text-neutral-500">
                        Refunded
                      </dt>

                      <dd className="font-semibold">
                        {formatCurrency(
                          refundInfo
                            .amount
                        )}
                      </dd>
                    </div>
                  )}
                </>
              )}
            </dl>

            {refundInfo.pending && (
              <div className="mt-5 flex items-center gap-2 border border-amber-200 bg-amber-50 px-4 py-3 text-xs font-medium text-amber-800">
                <LoaderCircle
                  size={14}
                  className="animate-spin"
                />

                Updating refund
                status automatically
              </div>
            )}
          </section>

          {/* INVOICE */}

          {invoice?.status ===
            "issued" && (
            <section className="border border-neutral-200 bg-white p-6">
              <div className="flex items-center gap-3">
                <ReceiptText className="text-amber-700" />

                <h2 className="font-serif text-xl">
                  Invoice
                </h2>
              </div>

              <div className="mt-5 border border-emerald-200 bg-emerald-50 p-4">
                <p className="text-xs font-semibold uppercase tracking-wider text-emerald-700">
                  Invoice issued
                </p>

                <p className="mt-2 break-all font-semibold text-emerald-950">
                  {
                    invoice
                      .invoiceNumber
                  }
                </p>

                {invoice
                  .issuedAt && (
                  <p className="mt-2 text-sm text-emerald-800">
                    {formatDate(
                      invoice
                        .issuedAt
                    )}
                  </p>
                )}
              </div>

              {invoice.notes && (
                <p className="mt-4 text-sm leading-6 text-neutral-600">
                  {
                    invoice.notes
                  }
                </p>
              )}
            </section>
          )}

          {/* ORDER SUMMARY */}

          <section className="border border-neutral-200 bg-white p-6">
            <div className="flex items-center gap-3">
              <ReceiptText className="text-amber-700" />

              <h2 className="font-serif text-xl">
                Order summary
              </h2>
            </div>

            <dl className="mt-5 space-y-3 text-sm">
              <div className="flex justify-between gap-4">
                <dt className="text-neutral-500">
                  Subtotal
                </dt>

                <dd>
                  {formatCurrency(
                    totals
                      .subtotal ||
                    0
                  )}
                </dd>
              </div>

              <div className="flex justify-between gap-4">
                <dt className="text-neutral-500">
                  Shipping
                </dt>

                <dd>
                  {Number(
                    totals
                      .shippingFee ||
                    0
                  ) ===
                  0
                    ? "Free"
                    : formatCurrency(
                        totals
                          .shippingFee
                      )}
                </dd>
              </div>

              <div className="flex justify-between gap-4">
                <dt className="text-neutral-500">
                  Discount
                </dt>

                <dd>
                  −{" "}

                  {formatCurrency(
                    totals
                      .discountAmount ||
                    0
                  )}
                </dd>
              </div>

              <div className="flex justify-between gap-4 border-t border-neutral-200 pt-4 text-base font-bold">
                <dt>
                  Grand total
                </dt>

                <dd>
                  {formatCurrency(
                    totals
                      .grandTotal ||
                    0
                  )}
                </dd>
              </div>

              {refundInfo.visible &&
                refundInfo
                  .amount >
                  0 && (
                  <div className="flex justify-between gap-4 border-t border-neutral-200 pt-4 font-semibold text-purple-700">
                    <dt>
                      Refunded
                    </dt>

                    <dd>
                      −{" "}

                      {formatCurrency(
                        refundInfo
                          .amount
                      )}
                    </dd>
                  </div>
                )}
            </dl>
          </section>
        </aside>
      </div>
    </div>
  </main>
);
}

export default OrderDetails;