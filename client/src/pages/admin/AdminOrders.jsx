import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CircleDollarSign,
  Clock3,
  LoaderCircle,
  PackageCheck,
  Search,
  ShoppingBag,
  Truck,
} from "lucide-react";

import {
  useEffect,
  useState,
} from "react";

import {
  Link,
  useSearchParams,
} from "react-router-dom";

import {
  getAdminOrders,
} from "../../services/adminOrderService.js";

import {
  formatCurrency,
} from "../../utils/currency.js";

const LIMIT = 12;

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
      dateStyle: "medium",
      timeStyle: "short",
    }
  ).format(date);
}

function statusClasses(
  status
) {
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
      String(
        status || ""
      ).toLowerCase()
    ] ||
    "border-neutral-200 bg-neutral-100 text-neutral-700"
  );
}

function AdminOrders() {
  const [
    searchParams,
    setSearchParams,
  ] = useSearchParams();

  const page =
    Math.max(
      Number.parseInt(
        searchParams.get(
          "page"
        ) || "1",
        10
      ),
      1
    );

  const status =
    searchParams.get(
      "status"
    ) || "all";

  const paymentStatus =
    searchParams.get(
      "paymentStatus"
    ) || "all";

  const sort =
    searchParams.get(
      "sort"
    ) || "newest";

  const search =
    searchParams.get(
      "search"
    ) || "";

  const [
    searchInput,
    setSearchInput,
  ] = useState(search);

  const [
    state,
    setState,
  ] = useState({
    loading: true,
    error: "",
    orders: [],

    summary: {
      totalOrders: 0,
      totalRevenue: 0,
      placed: 0,
      processing: 0,
      shipped: 0,
      delivered: 0,
      cancelled: 0,
    },

    pagination: {
      page: 1,
      totalPages: 1,
      totalOrders: 0,
      hasPreviousPage: false,
      hasNextPage: false,
    },
  });

  useEffect(() => {
    setSearchInput(search);
  }, [search]);

  useEffect(() => {
    let active = true;

    async function loadOrders() {
      setState(
        (current) => ({
          ...current,
          loading: true,
          error: "",
        })
      );

      try {
        const result =
          await getAdminOrders({
            page,
            limit: LIMIT,
            status,
            paymentStatus,
            search,
            sort,
          });

        if (!active) {
          return;
        }

        setState({
          loading: false,
          error: "",

          orders:
            Array.isArray(
              result?.orders
            )
              ? result.orders
              : [],

          summary: {
            totalOrders:
              result?.summary
                ?.totalOrders ||
              0,

            totalRevenue:
              result?.summary
                ?.totalRevenue ||
              0,

            placed:
              result?.summary
                ?.placed || 0,

            processing:
              result?.summary
                ?.processing ||
              0,

            shipped:
              result?.summary
                ?.shipped || 0,

            delivered:
              result?.summary
                ?.delivered ||
              0,

            cancelled:
              result?.summary
                ?.cancelled ||
              0,
          },

          pagination: {
            page:
              result?.pagination
                ?.page || 1,

            totalPages:
              result?.pagination
                ?.totalPages ||
              1,

            totalOrders:
              result?.pagination
                ?.totalOrders ||
              0,

            hasPreviousPage:
              Boolean(
                result?.pagination
                  ?.hasPreviousPage
              ),

            hasNextPage:
              Boolean(
                result?.pagination
                  ?.hasNextPage
              ),
          },
        });
      } catch (error) {
        if (!active) {
          return;
        }

        setState(
          (current) => ({
            ...current,
            loading: false,

            error:
              error.message ||
              "Admin orders could not be loaded.",
          })
        );
      }
    }

    loadOrders();

    return () => {
      active = false;
    };
  }, [
    page,
    status,
    paymentStatus,
    search,
    sort,
  ]);

  function updateFilters(
    changes
  ) {
    const next = {
      page: "1",
      status,
      paymentStatus,
      search,
      sort,
      ...changes,
    };

    Object.keys(
      next
    ).forEach(
      (key) => {
        if (
          next[key] === "" ||
          next[key] ===
            "all"
        ) {
          delete next[key];
        }
      }
    );

    setSearchParams(next);
  }

  function handleSearch(
    event
  ) {
    event.preventDefault();

    updateFilters({
      search:
        searchInput.trim(),
    });
  }

  function changePage(
    nextPage
  ) {
    const next = {
      status,
      paymentStatus,
      search,
      sort,

      page:
        String(nextPage),
    };

    Object.keys(
      next
    ).forEach(
      (key) => {
        if (
          next[key] === "" ||
          next[key] ===
            "all"
        ) {
          delete next[key];
        }
      }
    );

    setSearchParams(next);

    window.scrollTo({
      top: 0,
      behavior: "smooth",
    });
  }

  const summaryCards = [
    {
      label:
        "Total orders",

      value:
        state.summary
          .totalOrders,

      icon:
        ShoppingBag,
    },
    {
      label:
        "Order value",

      value:
        formatCurrency(
          state.summary
            .totalRevenue
        ),

      icon:
        CircleDollarSign,
    },
    {
      label:
        "Awaiting action",

      value:
        state.summary.placed,

      icon:
        Clock3,
    },
    {
      label:
        "In delivery",

      value:
        state.summary.shipped,

      icon:
        Truck,
    },
    {
      label:
        "Delivered",

      value:
        state.summary.delivered,

      icon:
        PackageCheck,
    },
  ];

  return (
    <main className="min-h-screen bg-neutral-100 px-4 py-10 sm:px-7 lg:px-10">
      <div className="mx-auto max-w-7xl">
        <header className="flex flex-col justify-between gap-5 border-b border-neutral-300 pb-8 lg:flex-row lg:items-end">
          <div>
            <p className="text-xs font-semibold tracking-[0.3em] text-amber-700">
              ADMIN OPERATIONS
            </p>

            <h1 className="mt-3 font-serif text-4xl text-neutral-950 sm:text-5xl">
              Order Management
            </h1>

            <p className="mt-4 text-neutral-600">
              Review, process and fulfil every customer order.
            </p>
          </div>

          <Link
            to="/"
            className="w-fit border border-neutral-300 bg-white px-5 py-3 text-sm font-semibold"
          >
            View storefront
          </Link>
        </header>

        <section className="mt-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
          {summaryCards.map(
            (card) => {
              const Icon =
                card.icon;

              return (
                <article
                  key={
                    card.label
                  }
                  className="border border-neutral-200 bg-white p-5"
                >
                  <Icon
                    size={22}
                    className="text-amber-700"
                  />

                  <p className="mt-5 text-xs font-semibold uppercase tracking-wider text-neutral-500">
                    {card.label}
                  </p>

                  <p className="mt-2 text-2xl font-bold text-neutral-950">
                    {card.value}
                  </p>
                </article>
              );
            }
          )}
        </section>

        <section className="mt-8 border border-neutral-200 bg-white p-5">
          <form
            onSubmit={
              handleSearch
            }
            className="grid gap-4 lg:grid-cols-[1fr_190px_190px_180px_auto]"
          >
            <label className="relative">
              <Search
                size={18}
                className="absolute left-4 top-1/2 -translate-y-1/2 text-neutral-400"
              />

              <input
                type="search"
                value={
                  searchInput
                }
                onChange={(
                  event
                ) =>
                  setSearchInput(
                    event.target
                      .value
                  )
                }
                placeholder="Order number, name, email or phone"
                className="h-12 w-full border border-neutral-300 pl-11 pr-4 outline-none focus:border-neutral-950"
              />
            </label>

            <select
              value={status}
              onChange={(
                event
              ) =>
                updateFilters({
                  status:
                    event.target
                      .value,
                })
              }
              className="h-12 border border-neutral-300 px-3 outline-none"
            >
              <option value="all">
                All statuses
              </option>
              <option value="placed">
                Placed
              </option>
              <option value="confirmed">
                Confirmed
              </option>
              <option value="processing">
                Processing
              </option>
              <option value="shipped">
                Shipped
              </option>
              <option value="delivered">
                Delivered
              </option>
              <option value="cancelled">
                Cancelled
              </option>
              <option value="returned">
                Returned
              </option>
            </select>

            <select
              value={
                paymentStatus
              }
              onChange={(
                event
              ) =>
                updateFilters({
                  paymentStatus:
                    event.target
                      .value,
                })
              }
              className="h-12 border border-neutral-300 px-3 outline-none"
            >
              <option value="all">
                All payments
              </option>
              <option value="pending">
                Pending
              </option>
              <option value="unpaid">
                Unpaid
              </option>
              <option value="paid">
                Paid
              </option>
              <option value="failed">
                Failed
              </option>
              <option value="refunded">
                Refunded
              </option>
            </select>

            <select
              value={sort}
              onChange={(
                event
              ) =>
                updateFilters({
                  sort:
                    event.target
                      .value,
                })
              }
              className="h-12 border border-neutral-300 px-3 outline-none"
            >
              <option value="newest">
                Newest first
              </option>
              <option value="oldest">
                Oldest first
              </option>
              <option value="highest">
                Highest value
              </option>
              <option value="lowest">
                Lowest value
              </option>
            </select>

            <button
              type="submit"
              className="h-12 bg-neutral-950 px-6 text-sm font-semibold text-white"
            >
              Search
            </button>
          </form>
        </section>

        {state.error && (
          <div className="mt-7 flex gap-3 border border-red-200 bg-red-50 p-5 text-red-700">
            <AlertCircle className="shrink-0" />

            <p>
              {state.error}
            </p>
          </div>
        )}

        {state.loading ? (
          <div className="mt-8 flex min-h-72 items-center justify-center border border-neutral-200 bg-white">
            <LoaderCircle className="animate-spin" />

            <span className="ml-3">
              Loading admin orders...
            </span>
          </div>
        ) : (
          !state.error && (
            <section className="mt-8 overflow-hidden border border-neutral-200 bg-white">
              <div className="hidden grid-cols-[1.25fr_1.2fr_0.9fr_0.8fr_0.8fr_auto] gap-4 border-b border-neutral-200 bg-neutral-50 px-5 py-4 text-xs font-bold uppercase tracking-wider text-neutral-500 lg:grid">
                <span>
                  Order
                </span>
                <span>
                  Customer
                </span>
                <span>
                  Date
                </span>
                <span>
                  Status
                </span>
                <span>
                  Total
                </span>
                <span>
                  Action
                </span>
              </div>

              {state.orders.length ===
              0 ? (
                <div className="px-6 py-16 text-center">
                  <ShoppingBag
                    size={45}
                    className="mx-auto text-neutral-300"
                  />

                  <h2 className="mt-5 font-serif text-2xl">
                    No matching orders
                  </h2>

                  <p className="mt-3 text-neutral-500">
                    Adjust the search or status filters.
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-neutral-200">
                  {state.orders.map(
                    (order) => {
                      const customer =
                        order
                          .customer
                          ?.user;

                      const customerName =
                        customer?.name ||
                        order
                          .shippingAddress
                          ?.fullName ||
                        "Guest customer";

                      const customerEmail =
                        customer?.email ||
                        order
                          .shippingAddress
                          ?.email ||
                        "";

                      return (
                        <article
                          key={
                            order._id ||
                            order.orderNumber
                          }
                          className="grid gap-4 px-5 py-5 lg:grid-cols-[1.25fr_1.2fr_0.9fr_0.8fr_0.8fr_auto] lg:items-center"
                        >
                          <div>
                            <p className="text-xs text-neutral-500 lg:hidden">
                              Order
                            </p>

                            <p className="font-bold">
                              {
                                order.orderNumber
                              }
                            </p>

                            <p className="mt-1 text-xs text-neutral-500">
                              {Array.isArray(
                                order.orderItems
                              )
                                ? order
                                    .orderItems
                                    .length
                                : 0}{" "}
                              product lines
                            </p>
                          </div>

                          <div>
                            <p className="text-xs text-neutral-500 lg:hidden">
                              Customer
                            </p>

                            <p className="font-semibold">
                              {
                                customerName
                              }
                            </p>

                            <p className="mt-1 truncate text-xs text-neutral-500">
                              {
                                customerEmail
                              }
                            </p>
                          </div>

                          <div>
                            <p className="text-xs text-neutral-500 lg:hidden">
                              Date
                            </p>

                            <p className="text-sm">
                              {formatDate(
                                order.placedAt ||
                                  order.createdAt
                              )}
                            </p>
                          </div>

                          <div>
                            <span
                              className={`inline-flex border px-3 py-2 text-xs font-bold uppercase ${statusClasses(
                                order.orderStatus
                              )}`}
                            >
                              {order.orderStatus ||
                                "placed"}
                            </span>
                          </div>

                          <p className="font-bold">
                            {formatCurrency(
                              order
                                .totals
                                ?.grandTotal ||
                                0
                            )}
                          </p>

                          <Link
                            to={`/admin/orders/${encodeURIComponent(
                              order.orderNumber
                            )}`}
                            className="inline-flex justify-center bg-neutral-950 px-5 py-3 text-sm font-semibold text-white"
                          >
                            Manage
                          </Link>
                        </article>
                      );
                    }
                  )}
                </div>
              )}
            </section>
          )
        )}

        {!state.loading &&
          !state.error &&
          state.pagination
            .totalPages > 1 && (
            <div className="mt-8 flex items-center justify-between">
              <button
                type="button"
                disabled={
                  !state.pagination
                    .hasPreviousPage
                }
                onClick={() =>
                  changePage(
                    page - 1
                  )
                }
                className="flex items-center gap-2 border border-neutral-300 bg-white px-5 py-3 disabled:opacity-40"
              >
                <ArrowLeft
                  size={17}
                />

                Previous
              </button>

              <p className="text-sm">
                Page{" "}
                {
                  state.pagination
                    .page
                }{" "}
                of{" "}
                {
                  state.pagination
                    .totalPages
                }
              </p>

              <button
                type="button"
                disabled={
                  !state.pagination
                    .hasNextPage
                }
                onClick={() =>
                  changePage(
                    page + 1
                  )
                }
                className="flex items-center gap-2 border border-neutral-300 bg-white px-5 py-3 disabled:opacity-40"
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

export default AdminOrders;