import {
  ArrowRight,
  Check,
  CheckCircle2,
  CircleAlert,
  Clock3,
  ImageOff,
  LoaderCircle,
  MapPin,
  PackageCheck,
  ShoppingBag,
} from "lucide-react";

import {
  useEffect,
  useState,
} from "react";

import {
  Link,
  useLocation,
  useParams,
} from "react-router-dom";

import {
  trackOrder,
} from "../services/orderService.js";

import {
  formatCurrency,
} from "../utils/currency.js";

function hasCompleteOrderData(
  order
) {
  return Boolean(
    order &&
      Array.isArray(
        order.orderItems
      ) &&
      order.shippingAddress &&
      order.totals
  );
}

function formatOrderDate(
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

function formatStatus(
  value
) {
  const status =
    String(
      value || "placed"
    )
      .trim()
      .toLowerCase();

  return (
    status.charAt(0).toUpperCase() +
    status.slice(1)
  );
}

function getPaymentLabel(
  method
) {
  const normalizedMethod =
    String(
      method || "cod"
    ).toLowerCase();

  if (
    normalizedMethod ===
    "cod"
  ) {
    return "Cash on Delivery";
  }

  return formatStatus(
    normalizedMethod
  );
}

function OrderSuccess() {
  const {
    orderNumber,
  } = useParams();

  const location =
    useLocation();

  const stateOrder =
    location.state?.order ||
    null;

  const stateTrackingToken =
    location.state
      ?.trackingToken ||
    "";

  /*
   * Use navigation-state data only when it
   * contains everything required by this page.
   *
   * A partial order object will trigger a fresh
   * secure tracking request instead.
   */
  const [
    order,
    setOrder,
  ] = useState(() =>
    hasCompleteOrderData(
      stateOrder
    )
      ? stateOrder
      : null
  );

  const [
    status,
    setStatus,
  ] = useState(() => ({
    loading:
      !hasCompleteOrderData(
        stateOrder
      ),

    error: "",
  }));

  useEffect(() => {
    let componentActive =
      true;

    /*
     * Save the secure token so the page remains
     * available after a browser refresh.
     */
    if (
      orderNumber &&
      stateTrackingToken
    ) {
      sessionStorage.setItem(
        `elegance-order-token:${orderNumber}`,
        stateTrackingToken
      );
    }

    /*
     * No API request is needed when the state
     * already contains a complete order.
     */
    if (
      hasCompleteOrderData(
        order
      )
    ) {
      setStatus({
        loading: false,
        error: "",
      });

      return () => {
        componentActive =
          false;
      };
    }

    async function loadOrder() {
      if (!orderNumber) {
        setStatus({
          loading: false,

          error:
            "The order number is missing.",
        });

        return;
      }

      const storedToken =
        sessionStorage.getItem(
          `elegance-order-token:${orderNumber}`
        );

      const trackingToken =
        stateTrackingToken ||
        storedToken;

      if (!trackingToken) {
        setStatus({
          loading: false,

          error:
            "This order cannot be reopened because its secure tracking token is unavailable.",
        });

        return;
      }

      setStatus({
        loading: true,
        error: "",
      });

      try {
        /*
         * The order service expects one object,
         * not two positional arguments.
         */
        const orderData =
          await trackOrder({
            orderNumber,
            trackingToken,
          });

        if (
          !componentActive
        ) {
          return;
        }

        if (!orderData) {
          throw new Error(
            "The server returned no order information."
          );
        }

        setOrder(
          orderData
        );

        setStatus({
          loading: false,
          error: "",
        });
      } catch (error) {
        if (
          !componentActive
        ) {
          return;
        }

        setStatus({
          loading: false,

          error:
            error.response?.data
              ?.message ||
            error.message ||
            "Order information could not be loaded.",
        });
      }
    }

    loadOrder();

    return () => {
      componentActive =
        false;
    };
  }, [
    order,
    orderNumber,
    stateTrackingToken,
  ]);

  if (status.loading) {
    return (
      <main className="flex min-h-[70vh] items-center justify-center bg-stone-50 px-6">
        <div className="text-center">
          <LoaderCircle
            size={42}
            className="mx-auto animate-spin text-amber-700"
          />

          <p className="mt-5 text-sm text-neutral-600">
            Loading your order...
          </p>
        </div>
      </main>
    );
  }

  if (
    status.error ||
    !order
  ) {
    return (
      <main className="flex min-h-[70vh] items-center justify-center bg-stone-50 px-6">
        <div className="max-w-lg text-center">
          <CircleAlert
            size={46}
            className="mx-auto text-red-700"
          />

          <h1 className="mt-6 font-serif text-4xl">
            Order information unavailable
          </h1>

          <p className="mt-4 leading-7 text-neutral-600">
            {status.error ||
              "The order could not be loaded."}
          </p>

          <Link
            to="/products"
            className="mt-8 inline-flex items-center gap-2 bg-neutral-950 px-7 py-4 text-sm font-semibold text-white transition hover:bg-amber-800"
          >
            Continue shopping

            <ArrowRight
              size={17}
            />
          </Link>
        </div>
      </main>
    );
  }

  /*
   * These safe values must be declared outside
   * useEffect so the JSX can use them.
   */
  const orderItems =
    Array.isArray(
      order.orderItems
    )
      ? order.orderItems
      : [];

  const totals =
    order.totals || {};

  const shippingAddress =
    order.shippingAddress ||
    {};

  const payment =
    order.payment || {};

  const placedDate =
    formatOrderDate(
      order.placedAt ||
        order.createdAt
    );

  const discountAmount =
    Number(
      totals.discountAmount ||
        0
    );

  return (
    <main className="min-h-screen bg-stone-50 px-6 py-12 lg:px-8 lg:py-16">
      <div className="mx-auto max-w-5xl">
        <section className="border border-emerald-200 bg-emerald-50 px-6 py-12 text-center sm:px-10">
          <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-emerald-700 text-white">
            <CheckCircle2
              size={42}
            />
          </div>

          <p className="mt-7 text-xs font-semibold tracking-[0.3em] text-emerald-800">
            ORDER CONFIRMED
          </p>

          <h1 className="mt-4 font-serif text-4xl text-neutral-950 sm:text-5xl">
            Thank you for your order
          </h1>

          <p className="mx-auto mt-5 max-w-2xl leading-7 text-neutral-700">
            Your selected pieces have been
            reserved and your order has been
            recorded successfully.
          </p>

          <div className="mt-8 inline-block border border-emerald-300 bg-white px-6 py-4">
            <p className="text-xs tracking-[0.2em] text-neutral-500">
              ORDER NUMBER
            </p>

            <p className="mt-2 text-xl font-semibold text-neutral-950">
              {order.orderNumber ||
                orderNumber}
            </p>
          </div>
        </section>

        <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_330px]">
          <section className="border border-neutral-200 bg-white p-6 sm:p-8">
            <div className="flex items-center gap-3">
              <ShoppingBag
                size={21}
                className="text-amber-700"
              />

              <h2 className="font-serif text-2xl">
                Ordered pieces
              </h2>
            </div>

            {orderItems.length >
            0 ? (
              <div className="mt-7 space-y-6">
                {orderItems.map(
                  (
                    item,
                    index
                  ) => {
                    const itemKey =
                      item._id ||
                      item.variant
                        ?._id ||
                      item.variant ||
                      item.sku ||
                      `${item.productName}-${index}`;

                    return (
                      <article
                        key={String(
                          itemKey
                        )}
                        className="grid grid-cols-[90px_1fr] gap-5 border-b border-neutral-200 pb-6 last:border-b-0 last:pb-0"
                      >
                        <div className="aspect-[3/4] overflow-hidden bg-neutral-200">
                          {item.image ? (
                            <img
                              src={
                                item.image
                              }
                              alt={
                                item.productName ||
                                "Ordered product"
                              }
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            <div className="flex h-full items-center justify-center text-neutral-400">
                              <ImageOff
                                size={26}
                              />
                            </div>
                          )}
                        </div>

                        <div>
                          <p className="text-xs uppercase tracking-[0.18em] text-amber-700">
                            {item.brand ||
                              "ÉLÉGANCE"}
                          </p>

                          {item.slug ? (
                            <Link
                              to={`/products/${item.slug}`}
                              className="mt-2 block font-serif text-xl transition hover:text-amber-700"
                            >
                              {item.productName ||
                                "Product"}
                            </Link>
                          ) : (
                            <p className="mt-2 font-serif text-xl">
                              {item.productName ||
                                "Product"}
                            </p>
                          )}

                          <p className="mt-3 text-sm text-neutral-500">
                            {item.color
                              ?.name ||
                              "Colour unavailable"}
                            {" · "}
                            {item.size ||
                              "Size unavailable"}
                          </p>

                          <p className="mt-1 text-xs text-neutral-400">
                            SKU:{" "}
                            {item.sku ||
                              "Unavailable"}
                          </p>

                          <div className="mt-4 flex justify-between gap-4 text-sm">
                            <span>
                              Quantity:{" "}
                              {Number(
                                item.quantity ||
                                  0
                              )}
                            </span>

                            <span className="font-semibold">
                              {formatCurrency(
                                Number(
                                  item.lineTotal ||
                                    0
                                )
                              )}
                            </span>
                          </div>
                        </div>
                      </article>
                    );
                  }
                )}
              </div>
            ) : (
              <div className="mt-7 border border-neutral-200 bg-neutral-50 p-6 text-center">
                <ShoppingBag
                  size={32}
                  className="mx-auto text-neutral-300"
                />

                <p className="mt-3 text-sm text-neutral-500">
                  Product details are unavailable for this order.
                </p>
              </div>
            )}
          </section>

          <aside className="space-y-6">
            <section className="border border-neutral-200 bg-white p-6">
              <div className="flex items-center gap-3">
                <PackageCheck
                  size={20}
                  className="text-amber-700"
                />

                <h2 className="font-serif text-xl">
                  Order summary
                </h2>
              </div>

              <div className="mt-6 space-y-4 text-sm">
                <div className="flex justify-between gap-4">
                  <span className="text-neutral-600">
                    Subtotal
                  </span>

                  <span>
                    {formatCurrency(
                      Number(
                        totals.subtotal ||
                          0
                      )
                    )}
                  </span>
                </div>

                <div className="flex justify-between gap-4">
                  <span className="text-neutral-600">
                    Shipping
                  </span>

                  <span>
                    {Number(
                      totals.shippingFee ||
                        0
                    ) === 0
                      ? "Complimentary"
                      : formatCurrency(
                          Number(
                            totals.shippingFee ||
                              0
                          )
                        )}
                  </span>
                </div>

                {discountAmount >
                  0 && (
                  <div className="flex justify-between gap-4 text-emerald-700">
                    <span>
                      Discount
                    </span>

                    <span>
                      −{" "}
                      {formatCurrency(
                        discountAmount
                      )}
                    </span>
                  </div>
                )}

                <div className="flex justify-between gap-4 border-t border-neutral-200 pt-4">
                  <span className="font-semibold">
                    Total
                  </span>

                  <span className="text-xl font-semibold">
                    {formatCurrency(
                      Number(
                        totals.grandTotal ||
                          0
                      )
                    )}
                  </span>
                </div>
              </div>
            </section>

            <section className="border border-neutral-200 bg-white p-6">
              <div className="flex items-center gap-3">
                <MapPin
                  size={20}
                  className="text-amber-700"
                />

                <h2 className="font-serif text-xl">
                  Delivery address
                </h2>
              </div>

              <address className="mt-5 not-italic text-sm leading-7 text-neutral-600">
                <strong className="text-neutral-950">
                  {shippingAddress.fullName ||
                    "Customer"}
                </strong>

                <br />

                {shippingAddress.addressLine1 ||
                  "Address unavailable"}

                <br />

                {shippingAddress.addressLine2 && (
                  <>
                    {
                      shippingAddress.addressLine2
                    }

                    <br />
                  </>
                )}

                {shippingAddress.city ||
                  "City"}

                {shippingAddress.state
                  ? `, ${shippingAddress.state}`
                  : ""}

                {shippingAddress.postalCode
                  ? ` ${shippingAddress.postalCode}`
                  : ""}

                <br />

                {shippingAddress.country ||
                  "India"}

                {shippingAddress.phone && (
                  <>
                    <br />

                    <span className="mt-2 inline-block">
                      Phone:{" "}
                      {
                        shippingAddress.phone
                      }
                    </span>
                  </>
                )}
              </address>
            </section>

            <section className="border border-neutral-200 bg-white p-6">
              <div className="flex items-center gap-3">
                <Clock3
                  size={20}
                  className="text-amber-700"
                />

                <h2 className="font-serif text-xl">
                  Order status
                </h2>
              </div>

              <div className="mt-5 space-y-3 text-sm">
                <p className="flex items-center gap-2 font-semibold text-emerald-700">
                  <Check
                    size={17}
                  />

                  {formatStatus(
                    order.orderStatus
                  )}
                </p>

                <p className="text-neutral-500">
                  Placed on{" "}
                  {placedDate}
                </p>

                <p className="text-neutral-500">
                  Payment:{" "}
                  {getPaymentLabel(
                    payment.method
                  )}
                </p>

                <p className="capitalize text-neutral-500">
                  Payment status:{" "}
                  {payment.status ||
                    "unpaid"}
                </p>
              </div>
            </section>
          </aside>
        </div>

        <div className="mt-10 flex flex-col items-center justify-center gap-4 sm:flex-row">
          <Link
            to="/products"
            className="inline-flex items-center gap-2 bg-neutral-950 px-8 py-4 text-sm font-semibold text-white transition hover:bg-amber-800"
          >
            Continue shopping

            <ArrowRight
              size={17}
            />
          </Link>

          <Link
            to="/account/orders"
            className="inline-flex items-center gap-2 border border-neutral-300 bg-white px-8 py-4 text-sm font-semibold text-neutral-800 transition hover:border-amber-700 hover:text-amber-700"
          >
            View My Orders
          </Link>
        </div>
      </div>
    </main>
  );
}

export default OrderSuccess;