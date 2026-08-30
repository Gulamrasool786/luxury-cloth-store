import {
  CheckCircle2,
  Copy,
  LoaderCircle,
  MapPin,
  PackageCheck,
  ReceiptText,
  Truck,
} from "lucide-react";

import {
  useEffect,
  useState,
} from "react";

import {
  Link,
  useLocation,
  useParams,
  useSearchParams,
} from "react-router-dom";

import {
  trackOrder,
} from "../services/orderService.js";

function formatCurrency(value) {
  return new Intl.NumberFormat(
    "en-IN",
    {
      style: "currency",
      currency: "INR",
      maximumFractionDigits: 0,
    }
  ).format(Number(value || 0));
}

function formatDate(value) {
  if (!value) {
    return "Not available";
  }

  return new Intl.DateTimeFormat(
    "en-IN",
    {
      dateStyle: "long",
      timeStyle: "short",
    }
  ).format(new Date(value));
}

function OrderSuccess() {
  const { orderNumber } =
    useParams();

  const location =
    useLocation();

  const [searchParams] =
    useSearchParams();

  const trackingToken =
    searchParams.get("token") ||
    location.state?.trackingToken ||
    "";

  const initialOrder =
    location.state?.order ||
    null;

  const [order, setOrder] =
    useState(initialOrder);

  const [status, setStatus] =
    useState({
      loading:
        !initialOrder,

      error: "",
    });

  const [copied, setCopied] =
    useState(false);

  useEffect(() => {
    if (
      initialOrder?.orderNumber ===
      orderNumber
    ) {
      return;
    }

    let active = true;

    async function loadOrder() {
      if (!trackingToken) {
        setStatus({
          loading: false,

          error:
            "The tracking token is missing. Use the original tracking link.",
        });

        return;
      }

      setStatus({
        loading: true,
        error: "",
      });

      try {
        const result =
          await trackOrder({
            orderNumber,
            trackingToken,
          });

        if (!active) {
          return;
        }

        setOrder(result);

        setStatus({
          loading: false,
          error: "",
        });
      } catch (error) {
        if (!active) {
          return;
        }

        setStatus({
          loading: false,

          error:
            error.message ||
            "Order information could not be loaded.",
        });
      }
    }

    loadOrder();

    return () => {
      active = false;
    };
  }, [
    initialOrder,
    orderNumber,
    trackingToken,
  ]);

  async function copyTrackingLink() {
    try {
      await navigator.clipboard.writeText(
        window.location.href
      );

      setCopied(true);

      window.setTimeout(
        () => setCopied(false),
        2000
      );
    } catch {
      setCopied(false);
    }
  }

  if (status.loading) {
    return (
      <main className="flex min-h-[70vh] items-center justify-center bg-stone-100 px-4">
        <div className="flex items-center gap-3 text-neutral-600">
          <LoaderCircle
            className="animate-spin"
          />

          Loading order information...
        </div>
      </main>
    );
  }

  if (status.error || !order) {
    return (
      <main className="min-h-[70vh] bg-stone-100 px-4 py-16">
        <div className="mx-auto max-w-xl border border-red-200 bg-white p-8 text-center">
          <h1 className="font-serif text-3xl">
            Order could not be loaded
          </h1>

          <p className="mt-4 text-sm leading-6 text-red-700">
            {status.error}
          </p>

          <Link
            to="/track-order"
            className="mt-7 inline-flex bg-neutral-950 px-6 py-3 text-sm font-semibold text-white"
          >
            Track an order
          </Link>
        </div>
      </main>
    );
  }

  const shipping =
    order.shippingAddress || {};

  const totals =
    order.totals || {};

  return (
    <main className="min-h-screen bg-stone-100 px-4 py-12 sm:px-6">
      <div className="mx-auto max-w-5xl">
        <section className="border border-emerald-200 bg-emerald-50 p-8 text-center sm:p-12">
          <CheckCircle2
            size={58}
            className="mx-auto text-emerald-700"
          />

          <p className="mt-5 text-xs font-semibold tracking-[0.3em] text-emerald-700">
            ORDER CONFIRMED
          </p>

          <h1 className="mt-4 font-serif text-4xl text-neutral-950 sm:text-5xl">
            Thank you for your order
          </h1>

          <p className="mx-auto mt-4 max-w-2xl leading-7 text-neutral-600">
            Your order has been placed
            successfully. Keep your tracking
            link safe so you can check its
            progress later.
          </p>

          <div className="mt-7 inline-block border border-emerald-300 bg-white px-6 py-4">
            <p className="text-xs uppercase tracking-wider text-neutral-500">
              Order number
            </p>

            <p className="mt-2 text-xl font-bold">
              {order.orderNumber}
            </p>
          </div>
        </section>

        <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_360px]">
          <section className="border border-neutral-200 bg-white p-6 sm:p-8">
            <div className="flex items-center gap-3">
              <PackageCheck className="text-amber-700" />

              <h2 className="font-serif text-2xl">
                Order items
              </h2>
            </div>

            <div className="mt-6 divide-y divide-neutral-200">
              {order.orderItems?.map(
                (item) => (
                  <article
                    key={
                      item._id ||
                      `${item.variant}-${item.sku}`
                    }
                    className="flex gap-4 py-5 first:pt-0"
                  >
                    <div className="h-28 w-20 shrink-0 overflow-hidden bg-stone-100">
                      {item.image ? (
                        <img
                          src={item.image}
                          alt={
                            item.productName
                          }
                          className="h-full w-full object-cover"
                        />
                      ) : null}
                    </div>

                    <div className="min-w-0 flex-1">
                      <h3 className="font-semibold text-neutral-950">
                        {item.productName}
                      </h3>

                      <p className="mt-2 text-xs text-neutral-500">
                        SKU: {item.sku}
                      </p>

                      <p className="mt-1 text-sm text-neutral-600">
                        {item.color?.name}
                        {" · "}
                        Size {item.size}
                        {" · "}
                        Qty {item.quantity}
                      </p>

                      <p className="mt-3 font-semibold">
                        {formatCurrency(
                          item.lineTotal
                        )}
                      </p>
                    </div>
                  </article>
                )
              )}
            </div>
          </section>

          <aside className="space-y-6">
            <section className="border border-neutral-200 bg-white p-6">
              <div className="flex items-center gap-3">
                <Truck className="text-amber-700" />

                <h2 className="font-serif text-xl">
                  Order status
                </h2>
              </div>

              <div className="mt-5">
                <span className="inline-flex bg-amber-50 px-3 py-2 text-xs font-semibold uppercase tracking-wider text-amber-800">
                  {order.orderStatus ||
                    "placed"}
                </span>

                <p className="mt-4 text-sm text-neutral-600">
                  Placed on{" "}
                  {formatDate(
                    order.placedAt ||
                      order.createdAt
                  )}
                </p>
              </div>
            </section>

            <section className="border border-neutral-200 bg-white p-6">
              <div className="flex items-center gap-3">
                <MapPin className="text-amber-700" />

                <h2 className="font-serif text-xl">
                  Delivery address
                </h2>
              </div>

              <div className="mt-5 space-y-1 text-sm leading-6 text-neutral-600">
                <p className="font-semibold text-neutral-950">
                  {shipping.fullName}
                </p>

                <p>
                  {shipping.addressLine1}
                </p>

                {shipping.addressLine2 && (
                  <p>
                    {shipping.addressLine2}
                  </p>
                )}

                <p>
                  {shipping.city},{" "}
                  {shipping.state}{" "}
                  {shipping.postalCode}
                </p>

                <p>
                  {shipping.country}
                </p>

                <p className="pt-2">
                  {shipping.phone}
                </p>

                <p>
                  {shipping.email}
                </p>
              </div>
            </section>

            <section className="border border-neutral-200 bg-white p-6">
              <div className="flex items-center gap-3">
                <ReceiptText className="text-amber-700" />

                <h2 className="font-serif text-xl">
                  Payment summary
                </h2>
              </div>

              <div className="mt-5 space-y-3 text-sm">
                <div className="flex justify-between">
                  <span className="text-neutral-500">
                    Subtotal
                  </span>

                  <span>
                    {formatCurrency(
                      totals.subtotal
                    )}
                  </span>
                </div>

                <div className="flex justify-between">
                  <span className="text-neutral-500">
                    Shipping
                  </span>

                  <span>
                    {totals.shippingFee
                      ? formatCurrency(
                          totals.shippingFee
                        )
                      : "Free"}
                  </span>
                </div>

                <div className="flex justify-between">
                  <span className="text-neutral-500">
                    Discount
                  </span>

                  <span>
                    −{" "}
                    {formatCurrency(
                      totals.discountAmount
                    )}
                  </span>
                </div>

                <div className="flex justify-between border-t border-neutral-200 pt-4 text-base font-bold">
                  <span>
                    Grand total
                  </span>

                  <span>
                    {formatCurrency(
                      totals.grandTotal
                    )}
                  </span>
                </div>

                <p className="pt-2 text-xs uppercase tracking-wider text-neutral-500">
                  Cash on Delivery
                </p>
              </div>
            </section>

            <button
              type="button"
              onClick={copyTrackingLink}
              className="flex w-full items-center justify-center gap-2 border border-neutral-950 bg-white px-5 py-4 text-sm font-semibold"
            >
              <Copy size={17} />

              {copied
                ? "Tracking link copied"
                : "Copy tracking link"}
            </button>
          </aside>
        </div>

        <div className="mt-8 flex flex-col gap-3 sm:flex-row">
          <Link
            to="/products"
            className="bg-neutral-950 px-7 py-4 text-center text-sm font-semibold text-white"
          >
            Continue shopping
          </Link>

          <Link
            to="/track-order"
            className="border border-neutral-300 bg-white px-7 py-4 text-center text-sm font-semibold"
          >
            Track another order
          </Link>
        </div>
      </div>
    </main>
  );
}

export default OrderSuccess;