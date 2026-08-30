import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  CreditCard,
  LoaderCircle,
  Package,
  Printer,
  ReceiptText,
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

import {
  getMyOrderByNumber,
} from "../../services/orderService.js";

import {
  formatCurrency,
} from "../../utils/currency.js";

/*
 * -------------------------------------------------------
 * HELPERS
 * -------------------------------------------------------
 */

function normalizeText(value) {
  return String(
    value || ""
  ).trim();
}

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

function formatAddress(
  address = {}
) {
  return [
    address.addressLine1,
    address.addressLine2,
    [
      address.city,
      address.state,
      address.postalCode,
    ]
      .filter(Boolean)
      .join(", "),
    address.country,
  ].filter(Boolean);
}

/*
 * -------------------------------------------------------
 * MAIN COMPONENT
 * -------------------------------------------------------
 */

function CustomerInvoice() {
  const {
    orderNumber,
  } = useParams();

  const [
    state,
    setState,
  ] = useState({
    loading: true,
    error: "",
    order: null,
  });

  useEffect(() => {
    let active = true;

    async function loadInvoice() {
      try {
        const order =
          await getMyOrderByNumber(
            orderNumber
          );

        if (!active) {
          return;
        }

        if (
          !order?.invoice ||
          order.invoice.status !==
            "issued" ||
          !order.invoice
            .invoiceNumber
        ) {
          setState({
            loading: false,

            error:
              "An invoice has not been issued for this order yet.",

            order,
          });

          return;
        }

        setState({
          loading: false,
          error: "",
          order,
        });
      } catch (error) {
        if (!active) {
          return;
        }

        setState({
          loading: false,

          error:
            error?.message ||
            "Invoice could not be loaded.",

          order: null,
        });
      }
    }

    loadInvoice();

    return () => {
      active = false;
    };
  }, [
    orderNumber,
  ]);

  const order =
    state.order;

  const invoice =
    order?.invoice ||
    {};

  const seller =
    invoice.seller ||
    {};

  const buyer =
    invoice.buyer ||
    {};

  const tax =
    invoice.tax ||
    {};

  const invoiceTotals =
    invoice.totals ||
    order?.totals ||
    {};

  const payment =
    order?.payment ||
    {};

  const items =
    useMemo(
      () =>
        Array.isArray(
          order?.orderItems
        )
          ? order.orderItems
          : [],
      [
        order?.orderItems,
      ]
    );

  const sellerAddress =
    formatAddress(
      seller
    );

  const buyerAddress =
    formatAddress(
      buyer
    );

  const paymentStatus =
    normalizeText(
      payment.status ||
        "unpaid"
    ).toLowerCase();

  const taxType =
    normalizeText(
      tax.type ||
        "none"
    ).toLowerCase();

  const hasTax =
    taxType !== "none" &&
    Number(
      tax.taxAmount ||
        0
    ) > 0;

  function handlePrint() {
    window.print();
  }

  /*
   * -----------------------------------------------------
   * LOADING
   * -----------------------------------------------------
   */

  if (state.loading) {
    return (
      <main className="flex min-h-[70vh] items-center justify-center bg-stone-100 px-5">
        <div className="flex items-center gap-3 text-neutral-600">
          <LoaderCircle
            className="animate-spin"
          />

          Loading invoice...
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
    !order
  ) {
    return (
      <main className="min-h-[70vh] bg-stone-100 px-5 py-16">
        <section className="mx-auto max-w-xl border border-red-200 bg-white p-8 text-center">
          <AlertCircle
            size={44}
            className="mx-auto text-red-700"
          />

          <h1 className="mt-5 font-serif text-3xl">
            Invoice unavailable
          </h1>

          <p className="mt-4 text-sm leading-6 text-red-700">
            {state.error}
          </p>

          <Link
            to={`/account/orders/${encodeURIComponent(
              orderNumber
            )}`}
            className="mt-7 inline-flex items-center gap-2 bg-neutral-950 px-6 py-3 text-sm font-semibold text-white"
          >
            <ArrowLeft
              size={17}
            />

            Return to order
          </Link>
        </section>
      </main>
    );
  }

  /*
   * -----------------------------------------------------
   * INVOICE
   * -----------------------------------------------------
   */

  return (
    <main className="min-h-screen bg-stone-100 px-4 py-10 sm:px-6 lg:px-8 print:bg-white print:p-0">
      <div className="mx-auto max-w-5xl">
        {/* ACTION BAR */}
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4 print:hidden">
          <Link
            to={`/account/orders/${encodeURIComponent(
              order.orderNumber
            )}`}
            className="inline-flex items-center gap-2 text-sm font-semibold text-neutral-600 transition hover:text-amber-700"
          >
            <ArrowLeft
              size={17}
            />

            Back to order
          </Link>

          <button
            type="button"
            onClick={
              handlePrint
            }
            className="inline-flex items-center gap-2 bg-neutral-950 px-6 py-3 text-sm font-semibold text-white transition hover:bg-amber-800"
          >
            <Printer
              size={18}
            />

            Print Invoice
          </button>
        </div>

        {/* PAPER */}
        <article
          id="customer-invoice"
          className="bg-white p-6 shadow-sm sm:p-10 lg:p-14 print:shadow-none"
        >
          {/* HEADER */}
          <header className="flex flex-col justify-between gap-8 border-b-2 border-neutral-950 pb-8 sm:flex-row">
            <div>
              <p className="font-serif text-3xl tracking-[0.18em] text-neutral-950 sm:text-4xl">
                ÉLÉGANCE
              </p>

              <p className="mt-2 text-xs font-semibold tracking-[0.3em] text-amber-700">
                LUXURY FASHION
              </p>

              <p className="mt-5 text-sm text-neutral-500">
                TAX INVOICE
              </p>
            </div>

            <div className="sm:text-right">
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-neutral-500">
                Invoice number
              </p>

              <p className="mt-2 break-all text-lg font-bold text-neutral-950">
                {
                  invoice.invoiceNumber
                }
              </p>

              <p className="mt-4 text-sm text-neutral-600">
                Issued{" "}
                {formatDate(
                  invoice.issuedAt
                )}
              </p>

              <span className="mt-4 inline-flex items-center gap-2 border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-bold uppercase text-emerald-700">
                <CheckCircle2
                  size={14}
                />

                Issued
              </span>
            </div>
          </header>

          {/* SELLER / BUYER */}
          <section className="grid gap-10 border-b border-neutral-200 py-9 sm:grid-cols-2">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-neutral-500">
                Seller
              </p>

              <h2 className="mt-3 text-lg font-bold text-neutral-950">
                {seller.businessName ||
                  "ÉLÉGANCE LUXURY FASHION"}
              </h2>

              <div className="mt-3 space-y-1 text-sm leading-6 text-neutral-600">
                {sellerAddress.map(
                  (
                    line,
                    index
                  ) => (
                    <p
                      key={`${line}-${index}`}
                    >
                      {line}
                    </p>
                  )
                )}

                {seller.email && (
                  <p className="pt-2">
                    {
                      seller.email
                    }
                  </p>
                )}

                {seller.phone && (
                  <p>
                    {
                      seller.phone
                    }
                  </p>
                )}

                {seller.gstin && (
                  <p className="pt-2 font-semibold text-neutral-800">
                    GSTIN:{" "}
                    {
                      seller.gstin
                    }
                  </p>
                )}
              </div>
            </div>

            <div>
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-neutral-500">
                Bill to
              </p>

              <h2 className="mt-3 text-lg font-bold text-neutral-950">
                {buyer.fullName ||
                  order.shippingAddress
                    ?.fullName ||
                  "Customer"}
              </h2>

              <div className="mt-3 space-y-1 text-sm leading-6 text-neutral-600">
                {(buyerAddress.length >
                0
                  ? buyerAddress
                  : formatAddress(
                      order.shippingAddress
                    )
                ).map(
                  (
                    line,
                    index
                  ) => (
                    <p
                      key={`${line}-${index}`}
                    >
                      {line}
                    </p>
                  )
                )}

                {(buyer.email ||
                  order.shippingAddress
                    ?.email) && (
                  <p className="pt-2">
                    {buyer.email ||
                      order
                        .shippingAddress
                        ?.email}
                  </p>
                )}

                {(buyer.phone ||
                  order.shippingAddress
                    ?.phone) && (
                  <p>
                    {buyer.phone ||
                      order
                        .shippingAddress
                        ?.phone}
                  </p>
                )}
              </div>
            </div>
          </section>

          {/* ORDER INFO */}
          <section className="grid gap-5 border-b border-neutral-200 py-7 text-sm sm:grid-cols-3">
            <div>
              <p className="text-neutral-500">
                Order number
              </p>

              <p className="mt-1 font-semibold">
                {
                  order.orderNumber
                }
              </p>
            </div>

            <div>
              <p className="text-neutral-500">
                Order date
              </p>

              <p className="mt-1 font-semibold">
                {formatDate(
                  order.placedAt ||
                    order.createdAt
                )}
              </p>
            </div>

            <div>
              <p className="text-neutral-500">
                Payment
              </p>

              <p className="mt-1 font-semibold capitalize">
                {payment.method ||
                  "cod"}

                {" · "}

                {paymentStatus}
              </p>
            </div>
          </section>

          {/* PRODUCTS */}
          <section className="py-9">
            <div className="flex items-center gap-3">
              <Package
                size={20}
                className="text-amber-700"
              />

              <h2 className="font-serif text-2xl">
                Products
              </h2>
            </div>

            {/* DESKTOP TABLE */}
            <div className="mt-6 hidden overflow-hidden border border-neutral-200 sm:block">
              <table className="w-full border-collapse text-left text-sm">
                <thead className="bg-stone-100">
                  <tr>
                    <th className="px-4 py-4 font-semibold">
                      Product
                    </th>

                    <th className="px-4 py-4 font-semibold">
                      Variant
                    </th>

                    <th className="px-4 py-4 text-right font-semibold">
                      Price
                    </th>

                    <th className="px-4 py-4 text-right font-semibold">
                      Qty
                    </th>

                    <th className="px-4 py-4 text-right font-semibold">
                      Total
                    </th>
                  </tr>
                </thead>

                <tbody>
                  {items.map(
                    (
                      item,
                      index
                    ) => (
                      <tr
                        key={
                          item._id ||
                          `${item.variant}-${index}`
                        }
                        className="border-t border-neutral-200"
                      >
                        <td className="px-4 py-5 align-top">
                          <p className="font-semibold">
                            {item.productName ||
                              "Product"}
                          </p>

                          <p className="mt-1 text-xs text-neutral-500">
                            SKU:{" "}
                            {item.sku ||
                              "—"}
                          </p>
                        </td>

                        <td className="px-4 py-5 align-top text-neutral-600">
                          <p>
                            {item.color
                              ?.name ||
                              "—"}
                          </p>

                          <p>
                            Size{" "}
                            {item.size ||
                              "—"}
                          </p>
                        </td>

                        <td className="px-4 py-5 text-right align-top">
                          {formatCurrency(
                            item.unitPrice ||
                              0
                          )}
                        </td>

                        <td className="px-4 py-5 text-right align-top">
                          {item.quantity ||
                            0}
                        </td>

                        <td className="px-4 py-5 text-right align-top font-semibold">
                          {formatCurrency(
                            item.lineTotal ||
                              0
                          )}
                        </td>
                      </tr>
                    )
                  )}
                </tbody>
              </table>
            </div>

            {/* MOBILE */}
            <div className="mt-6 divide-y divide-neutral-200 border border-neutral-200 sm:hidden">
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
                    className="p-4"
                  >
                    <p className="font-semibold">
                      {item.productName ||
                        "Product"}
                    </p>

                    <p className="mt-2 text-xs text-neutral-500">
                      SKU:{" "}
                      {item.sku ||
                        "—"}
                    </p>

                    <div className="mt-3 text-sm text-neutral-600">
                      <p>
                        {item.color
                          ?.name ||
                          "—"}

                        {" · "}

                        Size{" "}

                        {item.size ||
                          "—"}
                      </p>

                      <p>
                        Quantity:{" "}
                        {item.quantity ||
                          0}
                      </p>
                    </div>

                    <div className="mt-4 flex justify-between gap-3">
                      <span className="text-neutral-500">
                        Total
                      </span>

                      <strong>
                        {formatCurrency(
                          item.lineTotal ||
                            0
                        )}
                      </strong>
                    </div>
                  </article>
                )
              )}
            </div>
          </section>

          {/* TOTALS */}
          <section className="flex justify-end border-t border-neutral-200 pt-8">
            <div className="w-full max-w-md">
              <div className="space-y-3 text-sm">
                <div className="flex justify-between gap-5">
                  <span className="text-neutral-500">
                    Subtotal
                  </span>

                  <span>
                    {formatCurrency(
                      invoiceTotals.subtotal ||
                        0
                    )}
                  </span>
                </div>

                <div className="flex justify-between gap-5">
                  <span className="text-neutral-500">
                    Shipping
                  </span>

                  <span>
                    {Number(
                      invoiceTotals.shippingFee ||
                        0
                    ) === 0
                      ? "Free"
                      : formatCurrency(
                          invoiceTotals.shippingFee
                        )}
                  </span>
                </div>

                <div className="flex justify-between gap-5">
                  <span className="text-neutral-500">
                    Discount
                  </span>

                  <span>
                    −{" "}
                    {formatCurrency(
                      invoiceTotals.discountAmount ||
                        0
                    )}
                  </span>
                </div>

                {hasTax && (
                  <>
                    <div className="my-4 border-t border-neutral-200" />

                    <div className="flex justify-between gap-5">
                      <span className="text-neutral-500">
                        Taxable amount
                      </span>

                      <span>
                        {formatCurrency(
                          tax.taxableAmount ||
                            0
                        )}
                      </span>
                    </div>

                    {taxType ===
                      "cgst_sgst" && (
                      <>
                        <div className="flex justify-between gap-5">
                          <span className="text-neutral-500">
                            CGST{" "}
                            {Number(
                              tax.rate ||
                                0
                            ) /
                              2}
                            %
                          </span>

                          <span>
                            {formatCurrency(
                              tax.cgstAmount ||
                                0
                            )}
                          </span>
                        </div>

                        <div className="flex justify-between gap-5">
                          <span className="text-neutral-500">
                            SGST{" "}
                            {Number(
                              tax.rate ||
                                0
                            ) /
                              2}
                            %
                          </span>

                          <span>
                            {formatCurrency(
                              tax.sgstAmount ||
                                0
                            )}
                          </span>
                        </div>
                      </>
                    )}

                    {taxType ===
                      "igst" && (
                      <div className="flex justify-between gap-5">
                        <span className="text-neutral-500">
                          IGST{" "}
                          {Number(
                            tax.rate ||
                              0
                          )}
                          %
                        </span>

                        <span>
                          {formatCurrency(
                            tax.igstAmount ||
                              0
                          )}
                        </span>
                      </div>
                    )}

                    <div className="flex justify-between gap-5">
                      <span className="text-neutral-500">
                        Total tax
                      </span>

                      <span>
                        {formatCurrency(
                          tax.taxAmount ||
                            0
                        )}
                      </span>
                    </div>
                  </>
                )}

                <div className="mt-5 flex justify-between gap-5 border-t-2 border-neutral-950 pt-5 text-lg font-bold">
                  <span>
                    Grand total
                  </span>

                  <span>
                    {formatCurrency(
                      invoiceTotals.grandTotal ||
                        0
                    )}
                  </span>
                </div>
              </div>
            </div>
          </section>

          {/* PAYMENT */}
          <section className="mt-10 border-t border-neutral-200 pt-8">
            <div className="flex items-center gap-3">
              <CreditCard className="text-amber-700" />

              <h2 className="font-serif text-xl">
                Payment information
              </h2>
            </div>

            <div className="mt-5 grid gap-5 text-sm sm:grid-cols-2">
              <div>
                <p className="text-neutral-500">
                  Payment method
                </p>

                <p className="mt-1 font-semibold capitalize">
                  {payment.method ||
                    "cod"}
                </p>
              </div>

              <div>
                <p className="text-neutral-500">
                  Payment status
                </p>

                <p className="mt-1 font-semibold capitalize">
                  {
                    paymentStatus
                  }
                </p>
              </div>

              {payment.paidAt && (
                <div>
                  <p className="text-neutral-500">
                    Paid on
                  </p>

                  <p className="mt-1 font-semibold">
                    {formatDate(
                      payment.paidAt
                    )}
                  </p>
                </div>
              )}

              {(payment
                .razorpayPaymentId ||
                payment
                  .transactionId) && (
                <div>
                  <p className="text-neutral-500">
                    Transaction ID
                  </p>

                  <p className="mt-1 break-all font-semibold">
                    {payment
                      .razorpayPaymentId ||
                      payment
                        .transactionId}
                  </p>
                </div>
              )}
            </div>
          </section>

          {/* NOTES */}
          {invoice.notes && (
            <section className="mt-9 border-t border-neutral-200 pt-8">
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-neutral-500">
                Invoice notes
              </p>

              <p className="mt-3 text-sm leading-7 text-neutral-600">
                {
                  invoice.notes
                }
              </p>
            </section>
          )}

          {/* FOOTER */}
          <footer className="mt-10 border-t border-neutral-200 pt-7 text-center">
            <ReceiptText
              size={20}
              className="mx-auto text-amber-700"
            />

            <p className="mt-3 font-serif text-lg">
              Thank you for shopping
              with ÉLÉGANCE.
            </p>

            <p className="mt-2 text-xs text-neutral-500">
              This invoice was
              generated electronically.
            </p>
          </footer>
        </article>
      </div>
    </main>
  );
}

export default CustomerInvoice;