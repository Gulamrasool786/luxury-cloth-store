import {
  ArrowLeft,
  ArrowRight,
  BadgeCheck,
  CircleAlert,
  Eye,
  EyeOff,
  LoaderCircle,
  MessageSquareText,
  Search,
  ShieldCheck,
  Star,
} from "lucide-react";

import {
  useCallback,
  useEffect,
  useState,
} from "react";

import {
  Link,
  useSearchParams,
} from "react-router-dom";

import {
  getAdminReviews,
  updateAdminReviewStatus,
} from "../../services/adminReviewService.js";

const LIMIT = 12;

const fallbackImage =
  "https://placehold.co/500x650/171717/d4af37?text=ELEGANCE";

/*
 * =====================================================
 * HELPERS
 * =====================================================
 */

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

function getProductImage(
  product
) {
  const media =
    Array.isArray(
      product?.media
    )
      ? product.media
      : [];

  const primary =
    media.find(
      (item) =>
        item?.type ===
          "image" &&
        item?.isPrimary &&
        item?.url
    );

  if (
    primary?.url
  ) {
    return primary.url;
  }

  const first =
    media.find(
      (item) =>
        item?.type ===
          "image" &&
        item?.url
    );

  return (
    first?.url ||
    fallbackImage
  );
}

function reviewStatusClasses(
  status
) {
  if (
    status ===
    "published"
  ) {
    return "border-emerald-200 bg-emerald-50 text-emerald-800";
  }

  if (
    status ===
    "hidden"
  ) {
    return "border-red-200 bg-red-50 text-red-800";
  }

  return "border-neutral-200 bg-neutral-100 text-neutral-700";
}

function ReviewStars({
  rating,
}) {
  const value =
    Number(rating || 0);

  return (
    <div
      className="flex items-center gap-1"
      aria-label={`${value} out of 5 stars`}
    >
      {[1, 2, 3, 4, 5].map(
        (star) => {
          const active =
            star <= value;

          return (
            <Star
              key={star}
              size={17}
              className={
                active
                  ? "text-amber-500"
                  : "text-neutral-300"
              }
              fill={
                active
                  ? "currentColor"
                  : "none"
              }
            />
          );
        }
      )}
    </div>
  );
}

/*
 * =====================================================
 * ADMIN REVIEWS
 * =====================================================
 */

function AdminReviews() {
  const [
    searchParams,
    setSearchParams,
  ] = useSearchParams();

  /*
   * ===================================================
   * URL FILTERS
   * ===================================================
   */

  const page =
    Math.max(
      Number.parseInt(
        searchParams.get(
          "page"
        ) || "1",
        10
      ) || 1,
      1
    );

  const status =
    searchParams.get(
      "status"
    ) || "all";

  const rating =
    searchParams.get(
      "rating"
    ) || "all";

  const verified =
    searchParams.get(
      "verified"
    ) || "all";

  const sort =
    searchParams.get(
      "sort"
    ) || "newest";

  const search =
    searchParams.get(
      "search"
    ) || "";

  /*
   * ===================================================
   * FORM
   * ===================================================
   */

  const [
    searchInput,
    setSearchInput,
  ] =
    useState(search);

  /*
   * ===================================================
   * DATA
   * ===================================================
   */

  const [
    state,
    setState,
  ] = useState({
    loading: true,
    error: "",

    reviews: [],

    summary: {
      totalReviews: 0,
      published: 0,
      hidden: 0,
      verified: 0,
      averageRating: 0,
    },

    pagination: {
      page: 1,
      totalPages: 1,
      totalReviews: 0,
      hasPreviousPage: false,
      hasNextPage: false,
    },
  });

  const [
    updatingId,
    setUpdatingId,
  ] = useState("");

  const [
    actionMessage,
    setActionMessage,
  ] = useState("");

  const [
    actionError,
    setActionError,
  ] = useState("");

  /*
   * ===================================================
   * KEEP SEARCH INPUT SYNCED
   * ===================================================
   */

  useEffect(() => {
    setSearchInput(
      search
    );
  }, [search]);

  /*
   * ===================================================
   * LOAD REVIEWS
   * ===================================================
   */

  const loadReviews =
    useCallback(
      async ({
        showLoading = true,
      } = {}) => {
        if (showLoading) {
          setState(
            (current) => ({
              ...current,

              loading: true,
              error: "",
            })
          );
        }

        try {
          const result =
            await getAdminReviews({
              page,
              limit: LIMIT,
              status,
              rating,
              verified,
              search,
              sort,
            });

          setState({
            loading: false,
            error: "",

            reviews:
              Array.isArray(
                result?.reviews
              )
                ? result.reviews
                : [],

            summary: {
              totalReviews:
                Number(
                  result
                    ?.summary
                    ?.totalReviews ||
                    0
                ),

              published:
                Number(
                  result
                    ?.summary
                    ?.published ||
                    0
                ),

              hidden:
                Number(
                  result
                    ?.summary
                    ?.hidden ||
                    0
                ),

              verified:
                Number(
                  result
                    ?.summary
                    ?.verified ||
                    0
                ),

              averageRating:
                Number(
                  result
                    ?.summary
                    ?.averageRating ||
                    0
                ),
            },

            pagination: {
              page:
                Number(
                  result
                    ?.pagination
                    ?.page
                ) || page,

              totalPages:
                Math.max(
                  Number(
                    result
                      ?.pagination
                      ?.totalPages
                  ) || 1,
                  1
                ),

              totalReviews:
                Number(
                  result
                    ?.pagination
                    ?.totalReviews ||
                    0
                ),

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
          });
        } catch (error) {
          setState(
            (current) => ({
              ...current,

              loading: false,

              error:
                error?.message ||
                "Admin reviews could not be loaded.",
            })
          );
        }
      },
      [
        page,
        status,
        rating,
        verified,
        search,
        sort,
      ]
    );

  useEffect(() => {
    loadReviews();
  }, [loadReviews]);

  /*
   * ===================================================
   * FILTER HELPERS
   * ===================================================
   */

  function updateFilters(
    changes
  ) {
    const next = {
      page: "1",
      status,
      rating,
      verified,
      search,
      sort,
      ...changes,
    };

    Object.keys(
      next
    ).forEach(
      (key) => {
        if (
          next[key] ===
            "" ||
          next[key] ===
            "all"
        ) {
          delete next[key];
        }
      }
    );

    setSearchParams(
      next
    );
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

  function clearFilters() {
    setSearchInput("");

    setSearchParams({});
  }

  function changePage(
    nextPage
  ) {
    const next = {
      status,
      rating,
      verified,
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
          next[key] ===
            "" ||
          next[key] ===
            "all"
        ) {
          delete next[key];
        }
      }
    );

    setSearchParams(
      next
    );

    window.scrollTo({
      top: 0,
      behavior: "smooth",
    });
  }

  /*
   * ===================================================
   * MODERATION
   * ===================================================
   */

  async function handleStatusChange(
    review,
    nextStatus
  ) {
    if (
      !review?._id ||
      updatingId
    ) {
      return;
    }

    setUpdatingId(
      review._id
    );

    setActionError("");
    setActionMessage("");

    try {
      const result =
        await updateAdminReviewStatus(
          review._id,
          nextStatus
        );

      setActionMessage(
        result.message ||
          "Review updated successfully."
      );

      await loadReviews({
        showLoading:
          false,
      });
    } catch (error) {
      setActionError(
        error?.message ||
          "Review moderation failed."
      );
    } finally {
      setUpdatingId("");
    }
  }

  /*
   * ===================================================
   * SUMMARY CARDS
   * ===================================================
   */

  const summaryCards = [
    {
      label:
        "Total reviews",

      value:
        state.summary
          .totalReviews,

      icon:
        MessageSquareText,
    },

    {
      label:
        "Published",

      value:
        state.summary
          .published,

      icon:
        Eye,
    },

    {
      label:
        "Hidden",

      value:
        state.summary
          .hidden,

      icon:
        EyeOff,
    },

    {
      label:
        "Verified",

      value:
        state.summary
          .verified,

      icon:
        BadgeCheck,
    },

    {
      label:
        "Average rating",

      value:
        Number(
          state.summary
            .averageRating ||
            0
        ).toFixed(1),

      icon:
        Star,
    },
  ];

  /*
   * ===================================================
   * RENDER
   * ===================================================
   */

  return (
    <main className="min-h-screen bg-neutral-100 px-4 py-10 sm:px-7 lg:px-10">
      <div className="mx-auto max-w-7xl">
        {/* HEADER */}

        <header className="flex flex-col justify-between gap-5 border-b border-neutral-300 pb-8 lg:flex-row lg:items-end">
          <div>
            <p className="text-xs font-semibold tracking-[0.3em] text-amber-700">
              ADMIN OPERATIONS
            </p>

            <h1 className="mt-3 font-serif text-4xl text-neutral-950 sm:text-5xl">
              Review Moderation
            </h1>

            <p className="mt-4 max-w-2xl text-neutral-600">
              Monitor customer feedback, verify purchase history and control which reviews appear publicly.
            </p>
          </div>

          <div className="flex flex-wrap gap-3">
            <Link
              to="/admin/orders"
              className="border border-neutral-300 bg-white px-5 py-3 text-sm font-semibold transition hover:border-neutral-950"
            >
              Order Management
            </Link>

            <Link
              to="/"
              className="bg-neutral-950 px-5 py-3 text-sm font-semibold text-white transition hover:bg-amber-800"
            >
              View storefront
            </Link>
          </div>
        </header>

        {/* SUMMARY */}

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
                    {
                      card.label
                    }
                  </p>

                  <p className="mt-2 text-2xl font-bold text-neutral-950">
                    {
                      card.value
                    }
                  </p>
                </article>
              );
            }
          )}
        </section>

        {/* FILTERS */}

        <section className="mt-8 border border-neutral-200 bg-white p-5">
          <form
            onSubmit={
              handleSearch
            }
            className="grid gap-4 xl:grid-cols-[1fr_160px_150px_170px_170px_auto]"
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
                placeholder="Customer, product, order or review text"
                className="h-12 w-full border border-neutral-300 pl-11 pr-4 outline-none focus:border-neutral-950"
              />
            </label>

            <select
              value={
                status
              }
              onChange={(
                event
              ) =>
                updateFilters({
                  status:
                    event.target
                      .value,
                })
              }
              className="h-12 border border-neutral-300 px-3 outline-none focus:border-neutral-950"
            >
              <option value="all">
                All statuses
              </option>

              <option value="published">
                Published
              </option>

              <option value="hidden">
                Hidden
              </option>
            </select>

            <select
              value={
                rating
              }
              onChange={(
                event
              ) =>
                updateFilters({
                  rating:
                    event.target
                      .value,
                })
              }
              className="h-12 border border-neutral-300 px-3 outline-none focus:border-neutral-950"
            >
              <option value="all">
                All ratings
              </option>

              <option value="5">
                5 stars
              </option>

              <option value="4">
                4 stars
              </option>

              <option value="3">
                3 stars
              </option>

              <option value="2">
                2 stars
              </option>

              <option value="1">
                1 star
              </option>
            </select>

            <select
              value={
                verified
              }
              onChange={(
                event
              ) =>
                updateFilters({
                  verified:
                    event.target
                      .value,
                })
              }
              className="h-12 border border-neutral-300 px-3 outline-none focus:border-neutral-950"
            >
              <option value="all">
                All purchases
              </option>

              <option value="true">
                Verified only
              </option>

              <option value="false">
                Unverified only
              </option>
            </select>

            <select
              value={
                sort
              }
              onChange={(
                event
              ) =>
                updateFilters({
                  sort:
                    event.target
                      .value,
                })
              }
              className="h-12 border border-neutral-300 px-3 outline-none focus:border-neutral-950"
            >
              <option value="newest">
                Newest first
              </option>

              <option value="oldest">
                Oldest first
              </option>

              <option value="highest">
                Highest rating
              </option>

              <option value="lowest">
                Lowest rating
              </option>
            </select>

            <button
              type="submit"
              className="h-12 bg-neutral-950 px-6 text-sm font-semibold text-white transition hover:bg-amber-800"
            >
              Search
            </button>
          </form>

          <div className="mt-4 flex justify-end">
            <button
              type="button"
              onClick={
                clearFilters
              }
              className="text-xs font-semibold text-amber-700 underline underline-offset-4"
            >
              Clear filters
            </button>
          </div>
        </section>

        {/* ACTION SUCCESS */}

        {actionMessage && (
          <div className="mt-7 flex items-start gap-3 border border-emerald-200 bg-emerald-50 p-5 text-emerald-800">
            <ShieldCheck
              size={20}
              className="shrink-0"
            />

            <p>
              {
                actionMessage
              }
            </p>
          </div>
        )}

        {/* ACTION ERROR */}

        {actionError && (
          <div className="mt-7 flex items-start gap-3 border border-red-200 bg-red-50 p-5 text-red-700">
            <CircleAlert
              size={20}
              className="shrink-0"
            />

            <p>
              {
                actionError
              }
            </p>
          </div>
        )}

        {/* DATA ERROR */}

        {state.error && (
          <div className="mt-7 flex items-start gap-3 border border-red-200 bg-red-50 p-5 text-red-700">
            <CircleAlert
              className="shrink-0"
            />

            <p>
              {
                state.error
              }
            </p>
          </div>
        )}

        {/* LOADING */}

        {state.loading ? (
          <div className="mt-8 flex min-h-72 items-center justify-center border border-neutral-200 bg-white">
            <LoaderCircle
              className="animate-spin"
            />

            <span className="ml-3">
              Loading customer reviews...
            </span>
          </div>
        ) : (
          !state.error && (
            <>
              {/* EMPTY */}

              {state.reviews
                .length ===
              0 ? (
                <section className="mt-8 border border-neutral-200 bg-white px-6 py-16 text-center">
                  <MessageSquareText
                    size={46}
                    className="mx-auto text-neutral-300"
                  />

                  <h2 className="mt-5 font-serif text-2xl">
                    No matching reviews
                  </h2>

                  <p className="mt-3 text-neutral-500">
                    Adjust the current search or moderation filters.
                  </p>
                </section>
              ) : (
                /* REVIEWS */

                <section className="mt-8 space-y-5">
                  {state.reviews.map(
                    (review) => {
                      const product =
                        review.product ||
                        {};

                      const customer =
                        review.user ||
                        {};

                      const isUpdating =
                        updatingId ===
                        review._id;

                      const isPublished =
                        review.status ===
                        "published";

                      return (
                        <article
                          key={
                            review._id
                          }
                          className="overflow-hidden border border-neutral-200 bg-white"
                        >
                          {/* CARD HEADER */}

                          <div className="flex flex-col justify-between gap-4 border-b border-neutral-200 bg-neutral-50 px-5 py-4 sm:flex-row sm:items-center">
                            <div className="flex flex-wrap items-center gap-3">
                              <ReviewStars
                                rating={
                                  review.rating
                                }
                              />

                              <span className="text-sm font-bold">
                                {review.rating}/5
                              </span>

                              {review.verifiedPurchase && (
                                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
                                  <BadgeCheck
                                    size={15}
                                  />

                                  Verified Purchase
                                </span>
                              )}
                            </div>

                            <div className="flex flex-wrap items-center gap-3">
                              <span
                                className={`border px-3 py-1.5 text-xs font-bold uppercase ${reviewStatusClasses(
                                  review.status
                                )}`}
                              >
                                {review.status ||
                                  "published"}
                              </span>

                              <span className="text-xs text-neutral-500">
                                {formatDate(
                                  review.createdAt
                                )}
                              </span>
                            </div>
                          </div>

                          {/* CARD BODY */}

                          <div className="grid gap-7 p-5 lg:grid-cols-[220px_1fr_230px]">
                            {/* PRODUCT */}

                            <div>
                              <p className="text-xs font-bold uppercase tracking-wider text-neutral-400">
                                Product
                              </p>

                              <div className="mt-4 flex gap-4">
                                <div className="h-28 w-20 shrink-0 overflow-hidden bg-neutral-100">
                                  <img
                                    src={
                                      getProductImage(
                                        product
                                      )
                                    }
                                    alt={
                                      product.name ||
                                      "Product"
                                    }
                                    className="h-full w-full object-cover"
                                    onError={(
                                      event
                                    ) => {
                                      event.currentTarget.onerror =
                                        null;

                                      event.currentTarget.src =
                                        fallbackImage;
                                    }}
                                  />
                                </div>

                                <div className="min-w-0">
                                  {product.slug ? (
                                    <Link
                                      to={`/products/${encodeURIComponent(
                                        product.slug
                                      )}`}
                                      className="font-semibold text-neutral-950 transition hover:text-amber-700"
                                    >
                                      {product.name ||
                                        "Product"}
                                    </Link>
                                  ) : (
                                    <p className="font-semibold">
                                      {product.name ||
                                        "Deleted product"}
                                    </p>
                                  )}

                                  {product.brand
                                    ?.name && (
                                    <p className="mt-2 text-xs text-neutral-500">
                                      {
                                        product
                                          .brand
                                          .name
                                      }
                                    </p>
                                  )}

                                  <p className="mt-3 text-xs text-neutral-500">
                                    Public rating:{" "}
                                    <strong>
                                      {Number(
                                        product
                                          .ratings
                                          ?.average ||
                                          0
                                      ).toFixed(
                                        1
                                      )}
                                    </strong>
                                  </p>
                                </div>
                              </div>
                            </div>

                            {/* REVIEW CONTENT */}

                            <div>
                              <p className="text-xs font-bold uppercase tracking-wider text-neutral-400">
                                Customer review
                              </p>

                              {review.title && (
                                <h2 className="mt-4 font-serif text-xl text-neutral-950">
                                  {
                                    review.title
                                  }
                                </h2>
                              )}

                              <p className="mt-4 whitespace-pre-line leading-7 text-neutral-600">
                                {
                                  review.comment
                                }
                              </p>

                              {review.orderNumber && (
                                <p className="mt-5 text-xs text-neutral-500">
                                  Purchase order:{" "}

                                  <strong className="text-neutral-700">
                                    {
                                      review.orderNumber
                                    }
                                  </strong>
                                </p>
                              )}
                            </div>

                            {/* CUSTOMER + ACTION */}

                            <aside className="border-t border-neutral-200 pt-6 lg:border-l lg:border-t-0 lg:pl-6 lg:pt-0">
                              <p className="text-xs font-bold uppercase tracking-wider text-neutral-400">
                                Customer
                              </p>

                              <p className="mt-4 font-semibold text-neutral-950">
                                {customer.name ||
                                  "Customer"}
                              </p>

                              <p className="mt-1 break-all text-xs text-neutral-500">
                                {customer.email ||
                                  "Email unavailable"}
                              </p>

                              {review.purchaseOrder
                                ?.orderStatus && (
                                <p className="mt-4 text-xs capitalize text-neutral-500">
                                  Order status:{" "}

                                  <strong>
                                    {
                                      review
                                        .purchaseOrder
                                        .orderStatus
                                    }
                                  </strong>
                                </p>
                              )}

                              <div className="mt-6">
                                {isPublished ? (
                                  <button
                                    type="button"
                                    disabled={
                                      isUpdating
                                    }
                                    onClick={() =>
                                      handleStatusChange(
                                        review,
                                        "hidden"
                                      )
                                    }
                                    className="flex w-full items-center justify-center gap-2 border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-700 transition hover:bg-red-100 disabled:cursor-not-allowed disabled:opacity-50"
                                  >
                                    {isUpdating ? (
                                      <LoaderCircle
                                        size={17}
                                        className="animate-spin"
                                      />
                                    ) : (
                                      <EyeOff
                                        size={17}
                                      />
                                    )}

                                    {isUpdating
                                      ? "Updating..."
                                      : "Hide review"}
                                  </button>
                                ) : (
                                  <button
                                    type="button"
                                    disabled={
                                      isUpdating
                                    }
                                    onClick={() =>
                                      handleStatusChange(
                                        review,
                                        "published"
                                      )
                                    }
                                    className="flex w-full items-center justify-center gap-2 bg-neutral-950 px-4 py-3 text-sm font-semibold text-white transition hover:bg-amber-800 disabled:cursor-not-allowed disabled:opacity-50"
                                  >
                                    {isUpdating ? (
                                      <LoaderCircle
                                        size={17}
                                        className="animate-spin"
                                      />
                                    ) : (
                                      <Eye
                                        size={17}
                                      />
                                    )}

                                    {isUpdating
                                      ? "Updating..."
                                      : "Publish review"}
                                  </button>
                                )}
                              </div>
                            </aside>
                          </div>
                        </article>
                      );
                    }
                  )}
                </section>
              )}
            </>
          )
        )}

        {/* PAGINATION */}

        {!state.loading &&
          !state.error &&
          state.pagination
            .totalPages >
            1 && (
            <div className="mt-8 flex items-center justify-between gap-4">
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
                className="flex items-center gap-2 border border-neutral-300 bg-white px-5 py-3 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-40"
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
                    state.pagination
                      .page
                  }
                </strong>

                {" "}of{" "}

                <strong>
                  {
                    state.pagination
                      .totalPages
                  }
                </strong>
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
                className="flex items-center gap-2 border border-neutral-300 bg-white px-5 py-3 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-40"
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

export default AdminReviews;