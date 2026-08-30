import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  CheckCircle2,
  Clock3,
  LoaderCircle,
  Package,
  RotateCcw,
  ShoppingBag,
  Star,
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
  useSearchParams,
} from "react-router-dom";

import {
  cancelMyOrder,
  getMyOrders,
} from "../services/orderService.js";

import {
  formatCurrency,
} from "../utils/currency.js";

const ORDERS_PER_PAGE = 8;

const REFUND_POLL_INTERVAL =
  2500;

const PASSIVE_REFRESH_INTERVAL =
  30000;

/*
 * -------------------------------------------------------
 * TEXT HELPER
 * -------------------------------------------------------
 */

function normalizeText(value) {
  return String(
    value || ""
  ).trim();
}

/*
 * -------------------------------------------------------
 * DATE
 * -------------------------------------------------------
 */

function formatDate(value) {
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
      dateStyle:
        "medium",

      timeStyle:
        "short",
    }
  ).format(date);
}

/*
 * -------------------------------------------------------
 * ORDER STATUS COLOUR
 * -------------------------------------------------------
 */

function statusClasses(
  status
) {
  const classes = {
    placed:
      "bg-blue-50 text-blue-800 border-blue-200",

    confirmed:
      "bg-indigo-50 text-indigo-800 border-indigo-200",

    processing:
      "bg-amber-50 text-amber-800 border-amber-200",

    shipped:
      "bg-violet-50 text-violet-800 border-violet-200",

    delivered:
      "bg-emerald-50 text-emerald-800 border-emerald-200",

    cancelled:
      "bg-red-50 text-red-800 border-red-200",

    returned:
      "bg-orange-50 text-orange-800 border-orange-200",
  };

  return (
    classes[
      normalizeText(
        status || "placed"
      ).toLowerCase()
    ] ||
    "bg-neutral-100 text-neutral-700 border-neutral-200"
  );
}

/*
 * -------------------------------------------------------
 * DELIVERED CHECK
 * -------------------------------------------------------
 */

function isDeliveredOrder(
  order
) {
  return (
    normalizeText(
      order?.orderStatus
    ).toLowerCase() ===
    "delivered"
  );
}

/*
 * -------------------------------------------------------
 * CUSTOMER CANCELLATION ELIGIBILITY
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

/*
 * -------------------------------------------------------
 * PAID RAZORPAY CHECK
 * -------------------------------------------------------
 *
 * We temporarily prevent customer-side cancellation
 * of a captured Razorpay order until STEP 7 connects
 * cancellation to the existing safe refund workflow.
 * -------------------------------------------------------
 */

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
 * REVIEW URL
 * -------------------------------------------------------
 */

function getReviewPath(
  item
) {
  const slug =
    normalizeText(
      item?.slug
    );

  if (!slug) {
    return "";
  }

  return `/products/${encodeURIComponent(
    slug
  )}#reviews`;
}

/*
 * -------------------------------------------------------
 * PAYMENT STATUS COLOUR
 * -------------------------------------------------------
 */

function paymentStatusClasses(
  status
) {
  const classes = {
    unpaid:
      "bg-neutral-100 text-neutral-700 border-neutral-200",

    pending:
      "bg-amber-50 text-amber-800 border-amber-200",

    paid:
      "bg-emerald-50 text-emerald-800 border-emerald-200",

    failed:
      "bg-red-50 text-red-800 border-red-200",

    expired:
      "bg-orange-50 text-orange-800 border-orange-200",

    refunded:
      "bg-purple-50 text-purple-800 border-purple-200",
  };

  return (
    classes[
      normalizeText(
        status || "unpaid"
      ).toLowerCase()
    ] ||
    classes.unpaid
  );
}

/*
 * -------------------------------------------------------
 * REFUND TIMESTAMP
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

/*
 * -------------------------------------------------------
 * LATEST REFUND
 * -------------------------------------------------------
 */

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

  return [
    ...refunds,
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

/*
 * -------------------------------------------------------
 * REFUND INFORMATION
 * -------------------------------------------------------
 */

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

  const hasProcessedRefund =
    refunds.some(
      (refund) =>
        normalizeText(
          refund?.status
        ).toLowerCase() ===
        "processed"
    );

  const hasPendingRefund =
    refunds.some(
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

  const hasFailedRefund =
    refunds.some(
      (refund) =>
        normalizeText(
          refund?.status
        ).toLowerCase() ===
        "failed"
    );

  const isFullRefund =
    paymentStatus ===
      "refunded" ||
    paymentRefundStatus ===
      "full" ||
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

  /*
   * FULL REFUND
   */

  if (isFullRefund) {
    return {
      status:
        "full",

      label:
        "Fully refunded",

      message:
        "Your payment has been fully refunded.",

      amount:
        Number(
          order?.payment
            ?.refundedAmount ??
            latestRefund
              ?.amount ??
            order?.totals
              ?.grandTotal ??
            0
        ),

      date:
        order?.payment
          ?.refundedAt ||
        latestRefund
          ?.processedAt ||
        latestRefund
          ?.gatewayCreatedAt ||
        null,

      reference:
        normalizeText(
          latestRefund
            ?.utr ||
            latestRefund
              ?.arn ||
            latestRefund
              ?.rrn ||
            latestRefund
              ?.refundId
        ),

      latestRefund,

      pending:
        false,
    };
  }

  /*
   * PARTIAL REFUND
   */

  if (
    paymentRefundStatus ===
      "partial" ||
    (
      hasProcessedRefund &&
      !isFullRefund
    )
  ) {
    return {
      status:
        "partial",

      label:
        "Partially refunded",

      message:
        "Part of your payment has been refunded.",

      amount:
        Number(
          order?.payment
            ?.refundedAmount ??
            latestRefund
              ?.amount ??
            0
        ),

      date:
        order?.payment
          ?.refundedAt ||
        latestRefund
          ?.processedAt ||
        null,

      reference:
        normalizeText(
          latestRefund
            ?.utr ||
            latestRefund
              ?.arn ||
            latestRefund
              ?.rrn ||
            latestRefund
              ?.refundId
        ),

      latestRefund,

      pending:
        false,
    };
  }

  /*
   * PENDING REFUND
   */

  if (
    paymentRefundStatus ===
      "pending" ||
    hasPendingRefund
  ) {
    return {
      status:
        "pending",

      label:
        "Refund processing",

      message:
        "Your refund has been submitted and is being processed.",

      amount:
        Number(
          latestRefund
            ?.amount ??
            order?.totals
              ?.grandTotal ??
            0
        ),

      date:
        latestRefund
          ?.requestedAt ||
        latestRefund
          ?.gatewayCreatedAt ||
        latestRefund
          ?.createdAt ||
        null,

      reference:
        normalizeText(
          latestRefund
            ?.refundId
        ),

      latestRefund,

      pending:
        true,
    };
  }

  /*
   * FAILED REFUND
   */

  if (
    paymentRefundStatus ===
      "failed" ||
    hasFailedRefund
  ) {
    return {
      status:
        "failed",

      label:
        "Refund needs attention",

      message:
        "The latest refund attempt was not completed. Please contact support if you need help.",

      amount:
        Number(
          latestRefund
            ?.amount ||
            0
        ),

      date:
        latestRefund
          ?.failedAt ||
        latestRefund
          ?.requestedAt ||
        null,

      reference:
        normalizeText(
          latestRefund
            ?.refundId
        ),

      latestRefund,

      pending:
        false,
    };
  }

  return {
    status:
      "none",

    label:
      "",

    message:
      "",

    amount:
      0,

    date:
      null,

    reference:
      "",

    latestRefund:
      null,

    pending:
      false,
  };
}

/*
 * -------------------------------------------------------
 * REFUND COLOURS
 * -------------------------------------------------------
 */

function refundClasses(
  status
) {
  const classes = {
    pending:
      "border-amber-200 bg-amber-50 text-amber-900",

    full:
      "border-emerald-200 bg-emerald-50 text-emerald-900",

    partial:
      "border-violet-200 bg-violet-50 text-violet-900",

    failed:
      "border-red-200 bg-red-50 text-red-800",
  };

  return (
    classes[
      status
    ] ||
    "border-neutral-200 bg-neutral-50 text-neutral-700"
  );
}

/*
 * -------------------------------------------------------
 * REFUND ICON
 * -------------------------------------------------------
 */

function RefundIcon({
  status,
}) {
  if (
    status ===
    "full"
  ) {
    return (
      <CheckCircle2
        size={20}
        className="shrink-0"
      />
    );
  }

  if (
    status ===
    "pending"
  ) {
    return (
      <Clock3
        size={20}
        className="shrink-0"
      />
    );
  }

  if (
    status ===
    "failed"
  ) {
    return (
      <XCircle
        size={20}
        className="shrink-0"
      />
    );
  }

  return (
    <RotateCcw
      size={20}
      className="shrink-0"
    />
  );
}

/*
 * =======================================================
 * MY ORDERS
 * =======================================================
 */

function MyOrders() {
  const [
    searchParams,
    setSearchParams,
  ] =
    useSearchParams();

  const parsedPage =
    Number.parseInt(
      searchParams.get(
        "page"
      ) || "1",
      10
    );

  const page =
    parsedPage > 0
      ? parsedPage
      : 1;

  /*
   * -----------------------------------------------------
   * ORDER STATE
   * -----------------------------------------------------
   */

  const [
    state,
    setState,
  ] =
    useState({
      loading:
        true,

      refreshing:
        false,

      error:
        "",

      orders:
        [],

      pagination: {
        page:
          1,

        totalPages:
          1,

        totalOrders:
          0,

        hasPreviousPage:
          false,

        hasNextPage:
          false,
      },
    });

  /*
   * -----------------------------------------------------
   * CANCELLATION STATE
   * -----------------------------------------------------
   */

  const [
    cancellation,
    setCancellation,
  ] =
    useState({
      orderNumber:
        "",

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
   * LOAD ORDERS
   * -----------------------------------------------------
   */

  const loadOrders =
    useCallback(
      async ({
        showLoading =
          false,

        silent =
          false,
      } = {}) => {
        if (
          showLoading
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
        } else if (
          !silent
        ) {
          setState(
            (
              current
            ) => ({
              ...current,

              refreshing:
                true,
            })
          );
        }

        try {
          const result =
            await getMyOrders(
              {
                page,

                limit:
                  ORDERS_PER_PAGE,
              }
            );

          setState(
            (
              current
            ) => ({
              ...current,

              loading:
                false,

              refreshing:
                false,

              error:
                "",

              orders:
                Array.isArray(
                  result
                    ?.orders
                )
                  ? result.orders
                  : [],

              pagination: {
                page:
                  result
                    ?.pagination
                    ?.page ||
                  page,

                totalPages:
                  result
                    ?.pagination
                    ?.totalPages ||
                  1,

                totalOrders:
                  result
                    ?.pagination
                    ?.totalOrders ||
                  0,

                hasPreviousPage:
                  Boolean(
                    result
                      ?.pagination
                      ?.hasPreviousPage
                  ),

                hasNextPage:
                  Boolean(
                    result
                      ?.pagination
                      ?.hasNextPage
                  ),
              },
            })
          );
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

              refreshing:
                false,

              error:
                error
                  ?.message ||
                "Your orders could not be loaded.",
            })
          );
        }
      },
      [
        page,
      ]
    );

  /*
   * -----------------------------------------------------
   * INITIAL LOAD
   * -----------------------------------------------------
   */

  useEffect(
    () => {
      loadOrders({
        showLoading:
          true,
      });
    },
    [
      loadOrders,
    ]
  );

  /*
   * -----------------------------------------------------
   * DETECT PENDING REFUNDS
   * -----------------------------------------------------
   */

  const hasPendingRefund =
    useMemo(
      () =>
        state.orders.some(
          (
            order
          ) =>
            getRefundInfo(
              order
            ).pending
        ),
      [
        state.orders,
      ]
    );

  /*
   * -----------------------------------------------------
   * AUTOMATIC REFUND / ORDER REFRESH
   * -----------------------------------------------------
   */

  useEffect(
    () => {
      const interval =
        hasPendingRefund
          ? REFUND_POLL_INTERVAL
          : PASSIVE_REFRESH_INTERVAL;

      const intervalId =
        window.setInterval(
          () => {
            if (
              document
                .visibilityState !==
              "visible"
            ) {
              return;
            }

            loadOrders({
              silent:
                true,
            });
          },
          interval
        );

      return () => {
        window.clearInterval(
          intervalId
        );
      };
    },
    [
      hasPendingRefund,
      loadOrders,
    ]
  );

  /*
   * -----------------------------------------------------
   * REFRESH AFTER RETURNING TO TAB
   * -----------------------------------------------------
   */

  useEffect(
    () => {
      function handleVisibilityChange() {
        if (
          document
            .visibilityState ===
          "visible"
        ) {
          loadOrders({
            silent:
              true,
          });
        }
      }

      document.addEventListener(
        "visibilitychange",
        handleVisibilityChange
      );

      return () => {
        document.removeEventListener(
          "visibilitychange",
          handleVisibilityChange
        );
      };
    },
    [
      loadOrders,
    ]
  );

  /*
   * -----------------------------------------------------
   * OPEN CANCELLATION FORM
   * -----------------------------------------------------
   */

  function beginCancellation(
    order
  ) {
    if (
      !canCustomerCancelOrder(
        order
      )
    ) {
      return;
    }

    setCancellation({
      orderNumber:
        order
          .orderNumber,

      reason:
        "",

      loading:
        false,

      error:
        "",

      success:
        "",
    });
  }

  /*
   * -----------------------------------------------------
   * CLOSE CANCELLATION FORM
   * -----------------------------------------------------
   */

  function closeCancellation() {
    if (
      cancellation
        .loading
    ) {
      return;
    }

    setCancellation({
      orderNumber:
        "",

      reason:
        "",

      loading:
        false,

      error:
        "",

      success:
        "",
    });
  }

  /*
   * -----------------------------------------------------
   * CANCELLATION REASON
   * -----------------------------------------------------
   */

  function handleCancellationReasonChange(
    event
  ) {
    const value =
      event.target
        .value;

    setCancellation(
      (
        current
      ) => ({
        ...current,

        reason:
          value,

        error:
          "",

        success:
          "",
      })
    );
  }

  /*
   * -----------------------------------------------------
   * CANCEL ORDER
   * -----------------------------------------------------
   */

  async function handleCancelOrder(
    order
  ) {
    if (
      cancellation
        .loading
    ) {
      return;
    }

    const reason =
      normalizeText(
        cancellation
          .reason
      );

    if (
      reason.length <
      5
    ) {
      setCancellation(
        (
          current
        ) => ({
          ...current,

          error:
            "Please provide a cancellation reason of at least 5 characters.",

          success:
            "",
        })
      );

      return;
    }

    if (
      reason.length >
      500
    ) {
      setCancellation(
        (
          current
        ) => ({
          ...current,

          error:
            "Cancellation reason cannot exceed 500 characters.",

          success:
            "",
        })
      );

      return;
    }

    const confirmed =
      window.confirm(
        `Cancel order ${order.orderNumber}?`
      );

    if (
      !confirmed
    ) {
      return;
    }

    try {
      setCancellation(
        (
          current
        ) => ({
          ...current,

          loading:
            true,

          error:
            "",

          success:
            "",
        })
      );

      const result =
        await cancelMyOrder(
          {
            orderNumber:
              order
                .orderNumber,

            reason,
          }
        );

      const updatedOrder =
        result
          ?.data
          ?.order;

      if (
        !updatedOrder
      ) {
        throw new Error(
          "The server did not return the cancelled order."
        );
      }

      /*
       * Immediately update this order locally.
       */
      setState(
        (
          current
        ) => ({
          ...current,

          orders:
            current
              .orders
              .map(
                (
                  currentOrder
                ) =>
                  currentOrder
                    .orderNumber ===
                  updatedOrder
                    .orderNumber
                    ? updatedOrder
                    : currentOrder
              ),
        })
      );

      /*
       * Keep success message visible.
       */
      setCancellation({
        orderNumber:
          "",

        reason:
          "",

        loading:
          false,

        error:
          "",

        success:
          result
            ?.message ||
          "Order cancelled successfully.",
      });

      /*
       * Server remains source of truth.
       */
      window.setTimeout(
        () => {
          loadOrders({
            silent:
              true,
          });
        },
        500
      );
    } catch (
      error
    ) {
      setCancellation(
        (
          current
        ) => ({
          ...current,

          loading:
            false,

          error:
            error
              ?.message ||
            "The order could not be cancelled.",

          success:
            "",
        })
      );
    }
  }

  /*
   * -----------------------------------------------------
   * PAGE CHANGE
   * -----------------------------------------------------
   */

  function changePage(
    nextPage
  ) {
    setSearchParams({
      page:
        String(
          nextPage
        ),
    });

    window.scrollTo({
      top:
        0,

      behavior:
        "smooth",
    });
  }

  /*
   * -----------------------------------------------------
   * LOADING PAGE
   * -----------------------------------------------------
   */

  if (
    state.loading
  ) {
    return (
      <main className="flex min-h-[70vh] items-center justify-center bg-stone-50">
        <div className="flex items-center gap-3 text-neutral-600">
          <LoaderCircle
            className="animate-spin"
          />

          Loading your orders...
        </div>
      </main>
    );
  }

  /*
   * =====================================================
   * PAGE
   * =====================================================
   */

  return (
    <main className="min-h-screen bg-stone-50 px-5 py-14">
      <div className="mx-auto max-w-6xl">
        {/* HEADER */}

        <header className="border-b border-neutral-200 pb-8">
          <p className="text-xs font-semibold tracking-[0.3em] text-amber-700">
            YOUR ACCOUNT
          </p>

          <div className="mt-4 flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
            <div>
              <h1 className="font-serif text-4xl sm:text-5xl">
                My Orders
              </h1>

              <p className="mt-4 text-neutral-600">
                Review your purchases,
                delivery progress,
                payments, cancellations
                and refunds.
              </p>
            </div>

            <div className="flex items-center gap-3">
              {state.refreshing && (
                <div className="flex items-center gap-2 text-xs text-neutral-500">
                  <LoaderCircle
                    size={15}
                    className="animate-spin"
                  />

                  Updating
                </div>
              )}

              <div className="border border-neutral-200 bg-white px-5 py-3">
                Total orders:{" "}

                <strong>
                  {
                    state
                      .pagination
                      .totalOrders
                  }
                </strong>
              </div>
            </div>
          </div>
        </header>

        {/* PAGE ERROR */}

        {state.error && (
          <div className="mt-8 flex items-start gap-3 border border-red-200 bg-red-50 p-5 text-red-700">
            <AlertCircle
              className="shrink-0"
            />

            <p>
              {state.error}
            </p>
          </div>
        )}

        {/* CANCELLATION SUCCESS */}

        {cancellation
          .success && (
          <div className="mt-8 flex items-start gap-3 border border-emerald-200 bg-emerald-50 p-5 text-emerald-800">
            <CheckCircle2
              size={20}
              className="shrink-0"
            />

            <div className="flex-1">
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
              className="text-emerald-700"
              aria-label="Close success message"
            >
              <XCircle
                size={18}
              />
            </button>
          </div>
        )}

        {/* EMPTY ORDERS */}

        {!state.error &&
          state.orders
            .length ===
            0 && (
            <section className="mt-10 border border-neutral-200 bg-white px-6 py-16 text-center">
              <ShoppingBag
                size={48}
                className="mx-auto text-neutral-300"
              />

              <h2 className="mt-6 font-serif text-3xl">
                No customer orders yet
              </h2>

              <p className="mx-auto mt-4 max-w-lg text-neutral-600">
                Sign in before
                checkout and your new
                orders will appear
                here.
              </p>

              <Link
                to="/products"
                className="mt-8 inline-block bg-neutral-950 px-7 py-4 text-sm font-semibold text-white"
              >
                Explore products
              </Link>
            </section>
          )}

        {/* ORDER LIST */}

        {!state.error &&
          state.orders
            .length >
            0 && (
            <div className="mt-10 space-y-6">
              {state.orders.map(
                (
                  order
                ) => {
                  const items =
                    Array.isArray(
                      order
                        ?.orderItems
                    )
                      ? order
                          .orderItems
                      : [];

                  const totalQuantity =
                    items.reduce(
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

                  const paymentStatus =
                    normalizeText(
                      order
                        ?.payment
                        ?.status ||
                        "unpaid"
                    ).toLowerCase();

                  const paymentMethod =
                    normalizeText(
                      order
                        ?.payment
                        ?.method ||
                        "cod"
                    ).toLowerCase();

                  const refundInfo =
                    getRefundInfo(
                      order
                    );

                  const showRefund =
                    refundInfo
                      .status !==
                    "none";

                  const delivered =
                    isDeliveredOrder(
                      order
                    );

                  const canCancel =
                    canCustomerCancelOrder(
                      order
                    );

                  const paidRazorpay =
                    isPaidRazorpayOrder(
                      order
                    );

                  const cancellationOpen =
                    cancellation
                      .orderNumber ===
                    order
                      .orderNumber;

                  return (
                    <article
                      key={
                        order
                          ?._id ||
                        order
                          ?.orderNumber
                      }
                      className="overflow-hidden border border-neutral-200 bg-white"
                    >
                      {/* ORDER HEADER */}

                      <div className="flex flex-col justify-between gap-4 border-b border-neutral-200 bg-stone-100 p-5 sm:flex-row sm:items-center">
                        <div>
                          <p className="text-xs tracking-wider text-neutral-500">
                            ORDER NUMBER
                          </p>

                          <h2 className="mt-2 font-bold">
                            {
                              order
                                .orderNumber
                            }
                          </h2>
                        </div>

                        <span
                          className={`w-fit border px-3 py-2 text-xs font-bold uppercase ${statusClasses(
                            order
                              .orderStatus
                          )}`}
                        >
                          {
                            order
                              .orderStatus ||
                            "placed"
                          }
                        </span>
                      </div>

                      {/* DELIVERED NOTICE */}

                      {delivered && (
                        <div className="flex items-start gap-3 border-b border-emerald-200 bg-emerald-50 px-5 py-4 text-emerald-900">
                          <Star
                            size={19}
                            className="mt-0.5 shrink-0 text-amber-600"
                            fill="currentColor"
                          />

                          <div>
                            <p className="text-sm font-semibold">
                              Your order has
                              been delivered
                            </p>

                            <p className="mt-1 text-xs leading-5 text-emerald-700">
                              You can now
                              review products
                              from this order.
                            </p>
                          </div>
                        </div>
                      )}

                      {/* CANCELLED NOTICE */}

                      {normalizeText(
                        order
                          ?.orderStatus
                      ).toLowerCase() ===
                        "cancelled" && (
                        <div className="border-b border-red-200 bg-red-50 px-5 py-4">
                          <div className="flex items-start gap-3">
                            <XCircle
                              size={19}
                              className="mt-0.5 shrink-0 text-red-700"
                            />

                            <div>
                              <p className="text-sm font-semibold text-red-900">
                                Order cancelled
                              </p>

                              {order
                                ?.cancellation
                                ?.reason && (
                                <p className="mt-1 text-xs leading-5 text-red-700">
                                  Reason:{" "}
                                  {
                                    order
                                      .cancellation
                                      .reason
                                  }
                                </p>
                              )}

                              {order
                                ?.cancellation
                                ?.cancelledAt && (
                                <p className="mt-1 text-xs text-red-600">
                                  Cancelled:{" "}
                                  {formatDate(
                                    order
                                      .cancellation
                                      .cancelledAt
                                  )}
                                </p>
                              )}
                            </div>
                          </div>
                        </div>
                      )}

                      <div className="grid gap-7 p-5 lg:grid-cols-[1fr_280px]">
                        {/* LEFT */}

                        <div>
                          <div className="flex flex-wrap gap-6 text-sm text-neutral-600">
                            <span className="flex items-center gap-2">
                              <CalendarDays
                                size={17}
                              />

                              {formatDate(
                                order
                                  .placedAt ||
                                  order
                                    .createdAt
                              )}
                            </span>

                            <span className="flex items-center gap-2">
                              <Package
                                size={17}
                              />

                              {
                                totalQuantity
                              }{" "}
                              items
                            </span>
                          </div>

                          {/* PRODUCT CARDS */}

                          <div className="mt-6 flex flex-wrap gap-4">
                            {items
                              .slice(
                                0,
                                3
                              )
                              .map(
                                (
                                  item,
                                  index
                                ) => {
                                  const productSlug =
                                    normalizeText(
                                      item
                                        ?.slug
                                    );

                                  const productPath =
                                    productSlug
                                      ? `/products/${encodeURIComponent(
                                          productSlug
                                        )}`
                                      : "";

                                  const reviewPath =
                                    delivered
                                      ? getReviewPath(
                                          item
                                        )
                                      : "";

                                  const productImage =
                                    item
                                      ?.image ||
                                    "https://placehold.co/400x600/171717/d4af37?text=ELEGANCE";

                                  return (
                                    <div
                                      key={
                                        item
                                          ?._id ||
                                        `${item?.variant}-${index}`
                                      }
                                      className="flex min-w-[230px] flex-1 gap-4 border border-neutral-200 p-3"
                                    >
                                      {productPath ? (
                                        <Link
                                          to={
                                            productPath
                                          }
                                          className="h-24 w-16 shrink-0 overflow-hidden bg-neutral-100"
                                          aria-label={`Open ${
                                            item
                                              ?.productName ||
                                            "product"
                                          }`}
                                        >
                                          <img
                                            src={
                                              productImage
                                            }
                                            alt={
                                              item
                                                ?.productName ||
                                              "Product"
                                            }
                                            className="h-full w-full object-cover"
                                            onError={(
                                              event
                                            ) => {
                                              event.currentTarget.onerror =
                                                null;

                                              event.currentTarget.src =
                                                "https://placehold.co/400x600/171717/d4af37?text=ELEGANCE";
                                            }}
                                          />
                                        </Link>
                                      ) : (
                                        <div className="h-24 w-16 shrink-0 overflow-hidden bg-neutral-100">
                                          <img
                                            src={
                                              productImage
                                            }
                                            alt={
                                              item
                                                ?.productName ||
                                              "Product"
                                            }
                                            className="h-full w-full object-cover"
                                            onError={(
                                              event
                                            ) => {
                                              event.currentTarget.onerror =
                                                null;

                                              event.currentTarget.src =
                                                "https://placehold.co/400x600/171717/d4af37?text=ELEGANCE";
                                            }}
                                          />
                                        </div>
                                      )}

                                      <div className="min-w-0 flex-1">
                                        {productPath ? (
                                          <Link
                                            to={
                                              productPath
                                            }
                                            className="font-semibold text-neutral-950 transition hover:text-amber-800"
                                          >
                                            {item
                                              ?.productName ||
                                              "Product"}
                                          </Link>
                                        ) : (
                                          <p className="font-semibold">
                                            {item
                                              ?.productName ||
                                              "Product"}
                                          </p>
                                        )}

                                        <p className="mt-2 text-xs text-neutral-500">
                                          {item
                                            ?.color
                                            ?.name ||
                                            "Colour"}
                                          {" · "}
                                          {item
                                            ?.size ||
                                            "Size"}
                                        </p>

                                        <p className="mt-1 text-xs text-neutral-500">
                                          Quantity:{" "}
                                          {
                                            item
                                              ?.quantity
                                          }
                                        </p>

                                        {reviewPath && (
                                          <Link
                                            to={
                                              reviewPath
                                            }
                                            className="mt-3 inline-flex items-center gap-2 border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-900 transition hover:border-amber-600 hover:bg-amber-100"
                                          >
                                            <Star
                                              size={14}
                                            />

                                            Review this
                                            product
                                          </Link>
                                        )}
                                      </div>
                                    </div>
                                  );
                                }
                              )}
                          </div>

                          {/* EXTRA ITEM COUNT */}

                          {items.length >
                            3 && (
                            <p className="mt-3 text-xs text-neutral-500">
                              +
                              {items.length -
                                3}{" "}
                              more product
                              {items.length -
                                3 ===
                              1
                                ? ""
                                : "s"}{" "}
                              in this order.
                            </p>
                          )}

                          {/* REFUND */}

                          {showRefund && (
                            <div
                              className={`mt-6 border p-5 ${refundClasses(
                                refundInfo
                                  .status
                              )}`}
                            >
                              <div className="flex items-start gap-3">
                                <RefundIcon
                                  status={
                                    refundInfo
                                      .status
                                  }
                                />

                                <div className="min-w-0 flex-1">
                                  <div className="flex flex-wrap items-center justify-between gap-3">
                                    <div>
                                      <p className="text-xs font-bold uppercase tracking-[0.16em] opacity-70">
                                        Refund
                                      </p>

                                      <p className="mt-1 font-semibold">
                                        {
                                          refundInfo
                                            .label
                                        }
                                      </p>
                                    </div>

                                    {refundInfo
                                      .amount >
                                      0 && (
                                      <p className="font-semibold">
                                        {formatCurrency(
                                          refundInfo
                                            .amount
                                        )}
                                      </p>
                                    )}
                                  </div>

                                  <p className="mt-2 text-sm opacity-80">
                                    {
                                      refundInfo
                                        .message
                                    }
                                  </p>

                                  {refundInfo
                                    .date && (
                                    <p className="mt-3 text-xs opacity-75">
                                      {refundInfo
                                        .status ===
                                      "full"
                                        ? "Refunded: "
                                        : refundInfo
                                              .status ===
                                            "pending"
                                          ? "Requested: "
                                          : "Updated: "}

                                      {formatDate(
                                        refundInfo
                                          .date
                                      )}
                                    </p>
                                  )}

                                  {refundInfo
                                    .reference && (
                                    <p className="mt-2 break-all text-xs opacity-75">
                                      Refund reference:{" "}
                                      {
                                        refundInfo
                                          .reference
                                      }
                                    </p>
                                  )}

                                  {refundInfo
                                    .pending && (
                                    <div className="mt-3 flex items-center gap-2 text-xs font-medium">
                                      <LoaderCircle
                                        size={14}
                                        className="animate-spin"
                                      />

                                      Status updates
                                      automatically
                                    </div>
                                  )}
                                </div>
                              </div>
                            </div>
                          )}
                        </div>

                        {/* RIGHT PANEL */}

                        <aside className="border-t border-neutral-200 pt-6 lg:border-l lg:border-t-0 lg:pl-7 lg:pt-0">
                          <p className="text-sm text-neutral-500">
                            Grand total
                          </p>

                          <p className="mt-2 text-2xl font-bold">
                            {formatCurrency(
                              order
                                ?.totals
                                ?.grandTotal ||
                                0
                            )}
                          </p>

                          {/* PAYMENT METHOD */}

                          <div className="mt-5">
                            <p className="text-xs font-semibold uppercase tracking-wider text-neutral-500">
                              Payment method
                            </p>

                            <p className="mt-1 text-sm font-medium uppercase text-neutral-800">
                              {
                                paymentMethod
                              }
                            </p>
                          </div>

                          {/* PAYMENT STATUS */}

                          <div className="mt-4">
                            <p className="text-xs font-semibold uppercase tracking-wider text-neutral-500">
                              Payment status
                            </p>

                            <span
                              className={`mt-2 inline-block border px-3 py-1.5 text-xs font-bold uppercase ${paymentStatusClasses(
                                paymentStatus
                              )}`}
                            >
                              {
                                paymentStatus
                              }
                            </span>
                          </div>

                          {/* REFUND STATUS */}

                          {showRefund && (
                            <div className="mt-4">
                              <p className="text-xs font-semibold uppercase tracking-wider text-neutral-500">
                                Refund status
                              </p>

                              <p className="mt-2 text-sm font-semibold">
                                {
                                  refundInfo
                                    .label
                                }
                              </p>
                            </div>
                          )}

                          {/* DETAILS */}

                          <Link
                            to={`/account/orders/${encodeURIComponent(
                              order
                                .orderNumber
                            )}`}
                            className="mt-6 inline-flex w-full items-center justify-center bg-neutral-950 px-5 py-3 text-sm font-semibold text-white transition hover:bg-amber-800"
                          >
                            View order details
                          </Link>

                          {/* NORMAL CANCELLATION */}

                          {canCancel &&
                            !paidRazorpay &&
                            !cancellationOpen && (
                            <button
                              type="button"
                              onClick={() =>
                                beginCancellation(
                                  order
                                )
                              }
                              className="mt-3 inline-flex w-full items-center justify-center gap-2 border border-red-200 bg-white px-5 py-3 text-sm font-semibold text-red-700 transition hover:border-red-400 hover:bg-red-50"
                            >
                              <XCircle
                                size={17}
                              />

                              Cancel order
                            </button>
                          )}

                          {/* PAID RAZORPAY SAFETY */}

                          {canCancel &&
                            paidRazorpay && (
                            <div className="mt-3 border border-amber-200 bg-amber-50 p-4">
                              <p className="text-xs font-semibold text-amber-900">
                                Online payment
                              </p>

                              <p className="mt-2 text-xs leading-5 text-amber-800">
                                This order has
                                already been paid
                                through Razorpay.
                                Customer cancellation
                                will be enabled after
                                it is connected to
                                the secure refund
                                workflow.
                              </p>
                            </div>
                          )}

                          {/* CANCELLATION FORM */}

                          {cancellationOpen &&
                            !paidRazorpay && (
                            <div className="mt-4 border border-red-200 bg-red-50 p-4">
                              <div className="flex items-start gap-2">
                                <XCircle
                                  size={18}
                                  className="mt-0.5 shrink-0 text-red-700"
                                />

                                <div>
                                  <p className="text-sm font-semibold text-red-900">
                                    Cancel this
                                    order?
                                  </p>

                                  <p className="mt-1 text-xs leading-5 text-red-700">
                                    Once cancelled,
                                    this order cannot
                                    continue to
                                    shipment.
                                  </p>
                                </div>
                              </div>

                              <label className="mt-4 block">
                                <span className="text-xs font-semibold uppercase tracking-wider text-red-800">
                                  Cancellation
                                  reason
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
                                  maxLength={
                                    500
                                  }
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
                                  onClick={() =>
                                    handleCancelOrder(
                                      order
                                    )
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

                                      Confirm
                                      cancellation
                                    </>
                                  )}
                                </button>
                              </div>
                            </div>
                          )}
                        </aside>
                      </div>
                    </article>
                  );
                }
              )}
            </div>
          )}

        {/* PAGINATION */}

        {!state.error &&
          state.pagination
            .totalPages >
            1 && (
            <div className="mt-10 flex items-center justify-between gap-4">
              <button
                type="button"
                disabled={
                  !state
                    .pagination
                    .hasPreviousPage
                }
                onClick={() =>
                  changePage(
                    page - 1
                  )
                }
                className="flex items-center gap-2 border border-neutral-300 bg-white px-5 py-3 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <ArrowLeft
                  size={17}
                />

                Previous
              </button>

              <p className="text-sm text-neutral-600">
                Page{" "}
                <strong>
                  {
                    state
                      .pagination
                      .page
                  }
                </strong>{" "}
                of{" "}
                <strong>
                  {
                    state
                      .pagination
                      .totalPages
                  }
                </strong>
              </p>

              <button
                type="button"
                disabled={
                  !state
                    .pagination
                    .hasNextPage
                }
                onClick={() =>
                  changePage(
                    page + 1
                  )
                }
                className="flex items-center gap-2 border border-neutral-300 bg-white px-5 py-3 disabled:cursor-not-allowed disabled:opacity-40"
              >
                Next

                <ArrowRight
                  size={17}
                />
              </button>
            </div>
          )}
      </div>
    </main>
  );
}

export default MyOrders;