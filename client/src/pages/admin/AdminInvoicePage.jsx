import {
  useEffect,
  useState,
} from "react";

import {
  Link,
  useParams,
} from "react-router-dom";

import {
  getAdminInvoice,
} from "../../services/adminPaymentService.js";

function formatCurrency(
  value
) {
  return new Intl.NumberFormat(
    "en-IN",
    {
      style: "currency",
      currency: "INR",
      maximumFractionDigits: 2,
    }
  ).format(
    Number(value || 0)
  );
}

function formatDate(
  value
) {
  if (!value) {
    return "—";
  }

  return new Intl.DateTimeFormat(
    "en-IN",
    {
      dateStyle: "medium",
      timeStyle: "short",
    }
  ).format(
    new Date(value)
  );
}

function AddressBlock({
  title,
  data,
}) {
  if (!data) {
    return null;
  }

  return (
    <div>
      <p className="mb-3 text-xs font-semibold uppercase tracking-[0.2em] text-slate-500">
        {title}
      </p>

      <div className="space-y-1 text-sm leading-6 text-slate-700">
        <p className="font-semibold text-slate-950">
          {data.businessName ||
            data.fullName ||
            "—"}
        </p>

        {data.addressLine1 && (
          <p>
            {
              data.addressLine1
            }
          </p>
        )}

        {data.addressLine2 && (
          <p>
            {
              data.addressLine2
            }
          </p>
        )}

        {(data.city ||
          data.state ||
          data.postalCode) && (
          <p>
            {[
              data.city,
              data.state,
              data.postalCode,
            ]
              .filter(Boolean)
              .join(", ")}
          </p>
        )}

        {data.country && (
          <p>
            {data.country}
          </p>
        )}

        {data.email && (
          <p>
            {data.email}
          </p>
        )}

        {data.phone && (
          <p>
            {data.phone}
          </p>
        )}

        {data.gstin && (
          <p>
            GSTIN:{" "}
            {data.gstin}
          </p>
        )}
      </div>
    </div>
  );
}

function AdminInvoicePage() {
  const {
    orderNumber,
  } = useParams();

  const [
    order,
    setOrder,
  ] = useState(null);

  const [
    invoice,
    setInvoice,
  ] = useState(null);

  const [
    loading,
    setLoading,
  ] = useState(true);

  const [
    error,
    setError,
  ] = useState("");

  useEffect(() => {
    let active = true;

    async function loadInvoice() {
      try {
        setLoading(true);
        setError("");

        const result =
          await getAdminInvoice(
            orderNumber
          );

        if (!active) {
          return;
        }

        setOrder(
          result?.data?.order ||
          null
        );

        setInvoice(
          result?.data
            ?.invoice ||
          null
        );
      } catch (requestError) {
        if (!active) {
          return;
        }

        setError(
          requestError.message ||
          "Invoice could not be loaded."
        );
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    loadInvoice();

    return () => {
      active = false;
    };
  }, [orderNumber]);

  if (loading) {
    return (
      <main className="flex min-h-[60vh] items-center justify-center">
        <p className="text-slate-600">
          Loading invoice...
        </p>
      </main>
    );
  }

  if (
    error ||
    !invoice ||
    !order
  ) {
    return (
      <main className="mx-auto max-w-3xl px-4 py-16">
        <div className="rounded-2xl border border-red-200 bg-red-50 p-8 text-center">
          <h1 className="text-xl font-semibold text-red-900">
            Invoice unavailable
          </h1>

          <p className="mt-3 text-red-700">
            {error ||
              "Invoice data could not be found."}
          </p>

          <Link
            to={`/admin/orders/${orderNumber}`}
            className="mt-6 inline-block rounded-xl bg-slate-950 px-5 py-3 font-semibold text-white"
          >
            Return to order
          </Link>
        </div>
      </main>
    );
  }

  const items =
    order.orderItems ||
    order.items ||
    [];

  const totals =
    invoice.totals ||
    order.totals ||
    {};

  const tax =
    invoice.tax ||
    {};

  return (
    <main className="min-h-screen bg-slate-100 px-4 py-8 print:bg-white print:p-0">
      <div className="mx-auto mb-5 flex max-w-5xl items-center justify-between gap-4 print:hidden">
        <Link
          to={`/admin/orders/${orderNumber}`}
          className="rounded-xl border border-slate-300 bg-white px-5 py-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
        >
          ← Back to order
        </Link>

        <button
          type="button"
          onClick={() =>
            window.print()
          }
          className="rounded-xl bg-slate-950 px-6 py-3 text-sm font-semibold text-white transition hover:bg-slate-800"
        >
          Print / Save PDF
        </button>
      </div>

      <article className="mx-auto max-w-5xl bg-white p-8 shadow-xl sm:p-12 print:max-w-none print:p-0 print:shadow-none">
        <header className="flex flex-col justify-between gap-8 border-b border-slate-200 pb-8 sm:flex-row">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.3em] text-amber-600">
              ÉLÉGANCE
            </p>

            <h1 className="mt-3 text-4xl font-semibold tracking-tight text-slate-950">
              Invoice
            </h1>

            <p className="mt-3 text-sm text-slate-500">
              Luxury Fashion
            </p>
          </div>

          <div className="text-left sm:text-right">
            <p className="text-sm text-slate-500">
              Invoice number
            </p>

            <p className="mt-1 font-semibold text-slate-950">
              {
                invoice.invoiceNumber
              }
            </p>

            <p className="mt-4 text-sm text-slate-500">
              Order number
            </p>

            <p className="mt-1 font-semibold text-slate-950">
              {
                order.orderNumber
              }
            </p>

            <p className="mt-4 text-sm text-slate-500">
              Issued
            </p>

            <p className="mt-1 font-medium text-slate-950">
              {formatDate(
                invoice.issuedAt
              )}
            </p>
          </div>
        </header>

        <section className="grid gap-10 border-b border-slate-200 py-8 sm:grid-cols-2">
          <AddressBlock
            title="Seller"
            data={
              invoice.seller
            }
          />

          <AddressBlock
            title="Bill to"
            data={
              invoice.buyer
            }
          />
        </section>

        <section className="py-8">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[650px] border-collapse">
              <thead>
                <tr className="border-b-2 border-slate-950 text-left">
                  <th className="pb-4 text-xs font-semibold uppercase tracking-wider text-slate-600">
                    Item
                  </th>

                  <th className="pb-4 text-center text-xs font-semibold uppercase tracking-wider text-slate-600">
                    Quantity
                  </th>

                  <th className="pb-4 text-right text-xs font-semibold uppercase tracking-wider text-slate-600">
                    Price
                  </th>

                  <th className="pb-4 text-right text-xs font-semibold uppercase tracking-wider text-slate-600">
                    Total
                  </th>
                </tr>
              </thead>

              <tbody>
                {items.map(
                  (
                    item,
                    index
                  ) => {
                    const title =
                      item.title ||
                      item.productTitle ||
                      item.name ||
                      `Item ${
                        index +
                        1
                      }`;

                    const quantity =
                      Number(
                        item.quantity ||
                        1
                      );

                    const price =
                      Number(
                        item.price ||
                        0
                      );

                    return (
                      <tr
                        key={
                          item._id ||
                          `${title}-${index}`
                        }
                        className="border-b border-slate-200"
                      >
                        <td className="py-5">
                          <p className="font-medium text-slate-950">
                            {title}
                          </p>

                          {(item.size ||
                            item.color) && (
                            <p className="mt-1 text-sm text-slate-500">
                              {[
                                item.size &&
                                  `Size: ${item.size}`,
                                item.color &&
                                  `Color: ${item.color}`,
                              ]
                                .filter(
                                  Boolean
                                )
                                .join(
                                  " • "
                                )}
                            </p>
                          )}
                        </td>

                        <td className="py-5 text-center text-slate-700">
                          {
                            quantity
                          }
                        </td>

                        <td className="py-5 text-right text-slate-700">
                          {formatCurrency(
                            price
                          )}
                        </td>

                        <td className="py-5 text-right font-medium text-slate-950">
                          {formatCurrency(
                            price *
                              quantity
                          )}
                        </td>
                      </tr>
                    );
                  }
                )}
              </tbody>
            </table>
          </div>
        </section>

        <section className="flex justify-end border-t border-slate-200 pt-8">
          <div className="w-full max-w-md space-y-4">
            <div className="flex justify-between text-sm text-slate-600">
              <span>
                Subtotal
              </span>

              <span>
                {formatCurrency(
                  totals.subtotal
                )}
              </span>
            </div>

            <div className="flex justify-between text-sm text-slate-600">
              <span>
                Shipping
              </span>

              <span>
                {formatCurrency(
                  totals.shippingFee
                )}
              </span>
            </div>

            <div className="flex justify-between text-sm text-slate-600">
              <span>
                Discount
              </span>

              <span>
                -
                {formatCurrency(
                  totals.discountAmount
                )}
              </span>
            </div>

            {tax.type ===
              "cgst_sgst" && (
              <>
                <div className="flex justify-between text-sm text-slate-600">
                  <span>
                    CGST
                  </span>

                  <span>
                    {formatCurrency(
                      tax.cgstAmount
                    )}
                  </span>
                </div>

                <div className="flex justify-between text-sm text-slate-600">
                  <span>
                    SGST
                  </span>

                  <span>
                    {formatCurrency(
                      tax.sgstAmount
                    )}
                  </span>
                </div>
              </>
            )}

            {tax.type ===
              "igst" && (
              <div className="flex justify-between text-sm text-slate-600">
                <span>
                  IGST
                </span>

                <span>
                  {formatCurrency(
                    tax.igstAmount
                  )}
                </span>
              </div>
            )}

            <div className="flex justify-between border-t-2 border-slate-950 pt-4 text-lg font-semibold text-slate-950">
              <span>
                Grand total
              </span>

              <span>
                {formatCurrency(
                  totals.grandTotal
                )}
              </span>
            </div>

            <p className="text-right text-xs text-slate-500">
              Tax included in displayed price
            </p>
          </div>
        </section>

        <footer className="mt-12 border-t border-slate-200 pt-8">
          <div className="grid gap-6 sm:grid-cols-2">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-500">
                Payment
              </p>

              <p className="mt-3 font-medium capitalize text-slate-950">
                {order.payment
                  ?.status ||
                  "unpaid"}
              </p>

              <p className="mt-1 text-sm uppercase text-slate-600">
                {order.payment
                  ?.method ||
                  "COD"}
              </p>

              {order.payment
                ?.transactionId && (
                <p className="mt-1 break-all text-sm text-slate-600">
                  Transaction:{" "}
                  {
                    order.payment
                      .transactionId
                  }
                </p>
              )}
            </div>

            {invoice.notes && (
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-500">
                  Notes
                </p>

                <p className="mt-3 text-sm leading-6 text-slate-700">
                  {
                    invoice.notes
                  }
                </p>
              </div>
            )}
          </div>

          <p className="mt-10 text-center text-xs text-slate-400">
            This invoice was generated electronically.
          </p>
        </footer>
      </article>
    </main>
  );
}

export default AdminInvoicePage;