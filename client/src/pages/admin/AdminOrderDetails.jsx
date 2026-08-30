import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Circle,
  Clock3,
  CreditCard,
  LoaderCircle,
  MapPin,
  Package,
  Save,
  ShieldCheck,
  Truck,
  UserRound,
} from "lucide-react";

import {
  useEffect,
  useMemo,
  useState,
} from "react";

import {
  Link,
  useParams,
} from "react-router-dom";

import AdminPaymentInvoicePanel from "../../components/admin/AdminPaymentInvoicePanel.jsx";

import AdminOrderAuditTimeline from "../../components/admin/AdminOrderAuditTimeline.jsx";

import {
  getAdminOrderByNumber,
  updateAdminOrderStatus,
} from "../../services/adminOrderService.js";

import {
  formatCurrency,
} from "../../utils/currency.js";

const NEXT_STATUSES = {
  placed: [
    "confirmed",
    "cancelled",
  ],

  confirmed: [
    "processing",
    "cancelled",
  ],

  processing: [
    "shipped",
    "cancelled",
  ],

  shipped: [
    "delivered",
  ],

  delivered: [
    "returned",
  ],

  cancelled: [],

  returned: [],
};

function formatDate(value) {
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

  return new Intl.DateTimeFormat(
    "en-IN",
    {
      dateStyle: "long",
      timeStyle: "short",
    }
  ).format(date);
}

function AdminOrderDetails() {
  const {
    orderNumber,
  } = useParams();

  const [
    state,
    setState,
  ] = useState({
    loading: true,
    updating: false,
    error: "",
    success: "",
    order: null,
  });

  const [
    form,
    setForm,
  ] = useState({
    status: "",
    note: "",
    courierName: "",
    trackingNumber: "",
  });

  useEffect(() => {
    let active = true;

    async function loadOrder() {
      try {
        const order =
          await getAdminOrderByNumber(
            orderNumber
          );

        if (!active) {
          return;
        }

        setState({
          loading: false,
          updating: false,
          error: "",
          success: "",
          order,
        });

        setForm({
          status: "",
          note: "",

          courierName:
            order?.fulfillment
              ?.courierName ||
            "",

          trackingNumber:
            order?.fulfillment
              ?.trackingNumber ||
            "",
        });
      } catch (error) {
        if (!active) {
          return;
        }

        setState({
          loading: false,
          updating: false,

          error:
            error?.message ||
            "Order could not be loaded.",

          success: "",
          order: null,
        });
      }
    }

    loadOrder();

    return () => {
      active = false;
    };
  }, [orderNumber]);

  const totalQuantity =
    useMemo(() => {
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
            item.quantity ||
              0
          ),
        0
      );
    }, [state.order]);

    const refundNeedsPolling = useMemo(() => {
  const paymentRefundStatus =
    String(
      state.order?.payment?.refundStatus ||
        "none"
    ).toLowerCase();

  const refunds =
    Array.isArray(
      state.order?.refunds
    )
      ? state.order.refunds
      : [];

  const paymentIsWaiting =
    [
      "initiating",
      "pending",
    ].includes(
      paymentRefundStatus
    );

  const refundIsWaiting =
    refunds.some(
      (refund) =>
        [
          "initiating",
          "pending",
        ].includes(
          String(
            refund?.status || ""
          ).toLowerCase()
        )
    );

  return (
    paymentIsWaiting ||
    refundIsWaiting
  );
}, [
  state.order?.payment
    ?.refundStatus,
  state.order?.refunds,
]);
useEffect(() => {
  if (
    !refundNeedsPolling ||
    !orderNumber
  ) {
    return;
  }

  let cancelled = false;
  let requestInFlight = false;

  async function refreshOrder() {
    if (requestInFlight) {
      return;
    }

    requestInFlight = true;

    try {
      const refreshedOrder =
        await getAdminOrderByNumber(
          orderNumber
        );

      if (
        cancelled ||
        !refreshedOrder
      ) {
        return;
      }

      setState(
        (current) => ({
          ...current,

          order:
            refreshedOrder,
        })
      );
    } catch (error) {
      if (!cancelled) {
        console.error(
          "Automatic refund status refresh failed:",
          error
        );
      }
    } finally {
      requestInFlight = false;
    }
  }

  /*
   * Check immediately once the refund
   * becomes pending.
   */
  refreshOrder();

  /*
   * Then check MongoDB every 2 seconds.
   *
   * IMPORTANT:
   * This calls our own GET order endpoint.
   * It does NOT call Razorpay reconciliation.
   */
  const intervalId =
    window.setInterval(
      refreshOrder,
      2000
    );

  return () => {
    cancelled = true;

    window.clearInterval(
      intervalId
    );
  };
}, [
  refundNeedsPolling,
  orderNumber,
]);

  function handleFormChange(
    event
  ) {
    const {
      name,
      value,
    } = event.target;

    setForm(
      (current) => ({
        ...current,

        [name]:
          value,
      })
    );

    setState(
      (current) => ({
        ...current,
        error: "",
        success: "",
      })
    );
  }

  async function handleUpdate(
    event
  ) {
    event.preventDefault();

    if (
      state.updating ||
      !form.status
    ) {
      return;
    }

    if (
      form.status ===
        "cancelled" &&
      !form.note.trim()
    ) {
      setState(
        (current) => ({
          ...current,

          error:
            "A cancellation reason is required.",
        })
      );

      return;
    }

    setState(
      (current) => ({
        ...current,
        updating: true,
        error: "",
        success: "",
      })
    );

    try {
      const updatedOrder =
        await updateAdminOrderStatus({
          orderNumber,

          status:
            form.status,

          note:
            form.note.trim(),

          courierName:
            form.courierName.trim(),

          trackingNumber:
            form.trackingNumber.trim(),
        });

      setState({
        loading: false,
        updating: false,
        error: "",

        success:
          "Order status updated successfully.",

        order:
          updatedOrder,
      });

      setForm({
        status: "",
        note: "",

        courierName:
          updatedOrder
            ?.fulfillment
            ?.courierName ||
          "",

        trackingNumber:
          updatedOrder
            ?.fulfillment
            ?.trackingNumber ||
          "",
      });
    } catch (error) {
      setState(
        (current) => ({
          ...current,
          updating: false,

          error:
            error?.message ||
            "Order status could not be updated.",
        })
      );
    }
  }

  function handleOrderUpdated(
    updatedOrder
  ) {
    if (!updatedOrder) {
      return;
    }

    setState(
      (current) => ({
        ...current,

        order:
          updatedOrder,

        error: "",

        success:
          "Payment, refund, or invoice information updated successfully.",
      })
    );
  }

  if (state.loading) {
    return (
      <main className="flex min-h-[75vh] items-center justify-center bg-neutral-100">
        <LoaderCircle className="animate-spin" />

        <span className="ml-3">
          Loading admin order...
        </span>
      </main>
    );
  }

  if (
    state.error &&
    !state.order
  ) {
    return (
      <main className="min-h-[70vh] bg-neutral-100 px-5 py-16">
        <section className="mx-auto max-w-xl border border-red-200 bg-white p-8 text-center">
          <AlertCircle
            size={42}
            className="mx-auto text-red-700"
          />

          <h1 className="mt-5 font-serif text-3xl">
            Order unavailable
          </h1>

          <p className="mt-4 text-red-700">
            {state.error}
          </p>

          <Link
            to="/admin/orders"
            className="mt-7 inline-flex items-center gap-2 bg-neutral-950 px-6 py-3 text-sm font-semibold text-white"
          >
            <ArrowLeft
              size={17}
            />

            Back to orders
          </Link>
        </section>
      </main>
    );
  }

  const order =
    state.order;

  const customer =
    order?.customer?.user;

  const shipping =
    order?.shippingAddress ||
    {};

  const payment =
    order?.payment ||
    {};

  const totals =
    order?.totals ||
    {};

  const items =
    Array.isArray(
      order?.orderItems
    )
      ? order.orderItems
      : [];

  const history =
    Array.isArray(
      order?.statusHistory
    )
      ? [
          ...order.statusHistory,
        ].sort(
          (
            first,
            second
          ) =>
            new Date(
              second.changedAt
            ) -
            new Date(
              first.changedAt
            )
        )
      : [];

  /*
   * These are order statuses such as
   * confirmed, processing, and shipped.
   *
   * Do not use payment status options here.
   */
  const availableStatuses =
    NEXT_STATUSES[
      order?.orderStatus
    ] || [];

  return (
    <main className="min-h-screen bg-neutral-100 px-4 py-10 sm:px-7 lg:px-10">
      <div className="mx-auto max-w-7xl">
        <Link
          to="/admin/orders"
          className="inline-flex items-center gap-2 text-sm font-semibold text-neutral-600 hover:text-amber-700"
        >
          <ArrowLeft
            size={17}
          />

          Back to Order Management
        </Link>

        <header className="mt-7 flex flex-col justify-between gap-5 border-b border-neutral-300 pb-8 lg:flex-row lg:items-end">
          <div>
            <p className="text-xs font-bold tracking-[0.3em] text-amber-700">
              ADMIN ORDER
            </p>

            <h1 className="mt-3 font-serif text-4xl sm:text-5xl">
              {order.orderNumber}
            </h1>

            <p className="mt-4 text-neutral-600">
              {formatDate(
                order.placedAt ||
                  order.createdAt
              )}

              {" · "}

              {totalQuantity} items
            </p>
          </div>

          <span className="w-fit border border-neutral-300 bg-white px-5 py-3 text-sm font-bold uppercase">
            {order.orderStatus}
          </span>
        </header>

        {state.error && (
          <div className="mt-7 flex gap-3 border border-red-200 bg-red-50 p-5 text-red-700">
            <AlertCircle className="shrink-0" />

            <p>
              {state.error}
            </p>
          </div>
        )}

        {state.success && (
          <div className="mt-7 flex gap-3 border border-emerald-200 bg-emerald-50 p-5 text-emerald-800">
            <CheckCircle2 className="shrink-0" />

            <p>
              {state.success}
            </p>
          </div>
        )}

        <div className="mt-8 grid gap-8 xl:grid-cols-[1fr_390px]">
          <div className="space-y-7">
            <section className="border border-neutral-200 bg-white p-6">
              <div className="flex items-center gap-3">
                <Package className="text-amber-700" />

                <h2 className="font-serif text-2xl">
                  Products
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
                      className="grid gap-5 py-6 first:pt-0 sm:grid-cols-[90px_1fr_auto]"
                    >
                      <div className="aspect-[3/4] overflow-hidden bg-neutral-100">
                        {item.image && (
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
                        )}
                      </div>

                      <div>
                        <p className="font-bold">
                          {item.productName ||
                            "Product"}
                        </p>

                        <p className="mt-2 text-sm text-neutral-500">
                          SKU:{" "}
                          {item.sku ||
                            "Unavailable"}
                        </p>

                        <p className="mt-2 text-sm text-neutral-600">
                          {item.color
                            ?.name ||
                            "Colour"}

                          {" · "}

                          Size{" "}
                          {item.size ||
                            "—"}

                          {" · "}

                          Quantity{" "}
                          {item.quantity}
                        </p>
                      </div>

                      <p className="font-bold sm:text-right">
                        {formatCurrency(
                          item.lineTotal ||
                            0
                        )}
                      </p>
                    </article>
                  )
                )}
              </div>
            </section>

            <section className="grid gap-6 lg:grid-cols-2">
              <article className="border border-neutral-200 bg-white p-6">
                <div className="flex items-center gap-3">
                  <UserRound className="text-amber-700" />

                  <h2 className="font-serif text-xl">
                    Customer
                  </h2>
                </div>

                <div className="mt-5 space-y-2 text-sm">
                  <p className="font-bold">
                    {customer?.name ||
                      shipping.fullName ||
                      "Guest customer"}
                  </p>

                  <p className="text-neutral-600">
                    {customer?.email ||
                      shipping.email ||
                      "No email"}
                  </p>

                  <p className="text-neutral-600">
                    {customer?.phone ||
                      shipping.phone ||
                      "No phone"}
                  </p>

                  <p className="pt-2 text-xs font-bold uppercase tracking-wider text-neutral-500">
                    {customer
                      ? "Registered customer"
                      : "Guest checkout"}
                  </p>
                </div>
              </article>

              <article className="border border-neutral-200 bg-white p-6">
                <div className="flex items-center gap-3">
                  <MapPin className="text-amber-700" />

                  <h2 className="font-serif text-xl">
                    Delivery address
                  </h2>
                </div>

                <div className="mt-5 space-y-1 text-sm leading-6 text-neutral-600">
                  <p className="font-bold text-neutral-950">
                    {shipping.fullName ||
                      "Unavailable"}
                  </p>

                  <p>
                    {shipping.addressLine1 ||
                      "Address unavailable"}
                  </p>

                  {shipping.addressLine2 && (
                    <p>
                      {
                        shipping.addressLine2
                      }
                    </p>
                  )}

                  <p>
                    {[
                      shipping.city,
                      shipping.state,
                      shipping.postalCode,
                    ]
                      .filter(Boolean)
                      .join(", ")}
                  </p>

                  <p>
                    {shipping.country ||
                      "India"}
                  </p>
                </div>
              </article>
            </section>

            <section className="border border-neutral-200 bg-white p-6">
              <div className="flex items-center gap-3">
                <Clock3 className="text-amber-700" />

                <h2 className="font-serif text-2xl">
                  Status history
                </h2>
              </div>

              <div className="mt-7 space-y-6">
                {history.length ===
                0 ? (
                  <p className="text-neutral-500">
                    No status history is available for this older order.
                  </p>
                ) : (
                  history.map(
                    (
                      entry,
                      index
                    ) => (
                      <div
                        key={
                          entry._id ||
                          `${entry.status}-${index}`
                        }
                        className="flex gap-4"
                      >
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-neutral-950 text-white">
                          <Circle
                            size={12}
                            fill="currentColor"
                          />
                        </div>

                        <div>
                          <p className="font-bold capitalize">
                            {
                              entry.status
                            }
                          </p>

                          <p className="mt-1 text-sm text-neutral-600">
                            {entry.note ||
                              "Status updated."}
                          </p>

                          <p className="mt-2 text-xs text-neutral-400">
                            {formatDate(
                              entry.changedAt
                            )}

                            {entry.changedBy
                              ?.name
                              ? ` · ${entry.changedBy.name}`
                              : ""}
                          </p>
                        </div>
                      </div>
                    )
                  )
                )}
              </div>
            </section>
          </div>

          <aside className="space-y-7">
            <section className="border border-neutral-200 bg-white p-6">
              <div className="flex items-center gap-3">
                <ShieldCheck className="text-amber-700" />

                <h2 className="font-serif text-xl">
                  Update status
                </h2>
              </div>

              {availableStatuses.length >
              0 ? (
                <form
                  onSubmit={
                    handleUpdate
                  }
                  className="mt-6 space-y-5"
                >
                  <label className="block">
                    <span className="text-sm font-semibold">
                      Next status
                    </span>

                    <select
                      name="status"
                      value={
                        form.status
                      }
                      onChange={
                        handleFormChange
                      }
                      required
                      className="mt-2 h-12 w-full border border-neutral-300 px-3 outline-none focus:border-neutral-950"
                    >
                      <option value="">
                        Select status
                      </option>

                      {availableStatuses.map(
                        (
                          status
                        ) => (
                          <option
                            key={
                              status
                            }
                            value={
                              status
                            }
                          >
                            {status}
                          </option>
                        )
                      )}
                    </select>
                  </label>

                  {form.status ===
                    "shipped" && (
                    <>
                      <label className="block">
                        <span className="text-sm font-semibold">
                          Courier name
                        </span>

                        <input
                          type="text"
                          name="courierName"
                          value={
                            form.courierName
                          }
                          onChange={
                            handleFormChange
                          }
                          className="mt-2 h-12 w-full border border-neutral-300 px-3 outline-none focus:border-neutral-950"
                          placeholder="Example: Delhivery"
                        />
                      </label>

                      <label className="block">
                        <span className="text-sm font-semibold">
                          Tracking number
                        </span>

                        <input
                          type="text"
                          name="trackingNumber"
                          value={
                            form.trackingNumber
                          }
                          onChange={
                            handleFormChange
                          }
                          className="mt-2 h-12 w-full border border-neutral-300 px-3 outline-none focus:border-neutral-950"
                          placeholder="Enter tracking number"
                        />
                      </label>
                    </>
                  )}

                  <label className="block">
                    <span className="text-sm font-semibold">
                      {form.status ===
                      "cancelled"
                        ? "Cancellation reason"
                        : "Internal status note"}
                    </span>

                    <textarea
                      name="note"
                      value={
                        form.note
                      }
                      onChange={
                        handleFormChange
                      }
                      rows={4}
                      required={
                        form.status ===
                        "cancelled"
                      }
                      className="mt-2 w-full resize-none border border-neutral-300 p-3 outline-none focus:border-neutral-950"
                      placeholder={
                        form.status ===
                        "cancelled"
                          ? "Explain why this order is being cancelled."
                          : "Optional update note"
                      }
                    />
                  </label>

                  <button
                    type="submit"
                    disabled={
                      state.updating ||
                      !form.status
                    }
                    className="flex w-full items-center justify-center gap-2 bg-neutral-950 px-5 py-4 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:bg-neutral-400"
                  >
                    {state.updating ? (
                      <LoaderCircle
                        size={18}
                        className="animate-spin"
                      />
                    ) : (
                      <Save
                        size={18}
                      />
                    )}

                    {state.updating
                      ? "Updating..."
                      : "Update order"}
                  </button>
                </form>
              ) : (
                <p className="mt-5 border border-neutral-200 bg-neutral-50 p-4 text-sm text-neutral-600">
                  No further status changes are available for this order.
                </p>
              )}
            </section>

            <section className="border border-neutral-200 bg-white p-6">
              <div className="flex items-center gap-3">
                <Truck className="text-amber-700" />

                <h2 className="font-serif text-xl">
                  Fulfilment
                </h2>
              </div>

              <div className="mt-5 space-y-3 text-sm">
                <p>
                  <span className="text-neutral-500">
                    Courier:
                  </span>{" "}

                  {order.fulfillment
                    ?.courierName ||
                    "Not assigned"}
                </p>

                <p>
                  <span className="text-neutral-500">
                    Tracking:
                  </span>{" "}

                  {order.fulfillment
                    ?.trackingNumber ||
                    "Not assigned"}
                </p>

                <p>
                  <span className="text-neutral-500">
                    Shipped:
                  </span>{" "}

                  {formatDate(
                    order.fulfillment
                      ?.shippedAt
                  )}
                </p>

                <p>
                  <span className="text-neutral-500">
                    Delivered:
                  </span>{" "}

                  {formatDate(
                    order.fulfillment
                      ?.deliveredAt
                  )}
                </p>
              </div>
            </section>

            <section className="border border-neutral-200 bg-white p-6">
              <div className="flex items-center gap-3">
                <CreditCard className="text-amber-700" />

                <h2 className="font-serif text-xl">
                  Payment and totals
                </h2>
              </div>

              <dl className="mt-5 space-y-3 text-sm">
                <div className="flex justify-between">
                  <dt className="text-neutral-500">
                    Method
                  </dt>

                  <dd className="capitalize">
                    {payment.method ||
                      "cod"}
                  </dd>
                </div>

                <div className="flex justify-between">
                  <dt className="text-neutral-500">
                    Payment status
                  </dt>

                  <dd className="capitalize">
                    {payment.status ||
                      "unpaid"}
                  </dd>
                </div>

                {payment.refundStatus &&
                  payment.refundStatus !==
                    "none" && (
                    <div className="flex justify-between">
                      <dt className="text-neutral-500">
                        Refund status
                      </dt>

                      <dd className="capitalize">
                        {
                          payment.refundStatus
                        }
                      </dd>
                    </div>
                  )}

                {Number(
                  payment.refundedAmount ||
                    0
                ) > 0 && (
                  <div className="flex justify-between">
                    <dt className="text-neutral-500">
                      Refunded amount
                    </dt>

                    <dd>
                      {formatCurrency(
                        payment.refundedAmount
                      )}
                    </dd>
                  </div>
                )}

                <div className="flex justify-between border-t border-neutral-200 pt-3">
                  <dt className="text-neutral-500">
                    Subtotal
                  </dt>

                  <dd>
                    {formatCurrency(
                      totals.subtotal ||
                        0
                    )}
                  </dd>
                </div>

                <div className="flex justify-between">
                  <dt className="text-neutral-500">
                    Shipping
                  </dt>

                  <dd>
                    {formatCurrency(
                      totals.shippingFee ||
                        0
                    )}
                  </dd>
                </div>

                <div className="flex justify-between">
                  <dt className="text-neutral-500">
                    Discount
                  </dt>

                  <dd>
                    −{" "}
                    {formatCurrency(
                      totals.discountAmount ||
                        0
                    )}
                  </dd>
                </div>

                <div className="flex justify-between border-t border-neutral-200 pt-4 text-base font-bold">
                  <dt>
                    Grand total
                  </dt>

                  <dd>
                    {formatCurrency(
                      totals.grandTotal ||
                        0
                    )}
                  </dd>
                </div>
              </dl>
            </section>
          </aside>
        </div>

        <section className="mt-8">
          <AdminPaymentInvoicePanel
            order={order}
            onOrderUpdated={
              handleOrderUpdated
            }
          />
        </section>

        <section className="mt-8">
          <AdminOrderAuditTimeline
            order={order}
          />
        </section>
      </div>
    </main>
  );
}

export default AdminOrderDetails;