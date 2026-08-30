import{
  ArrowLeft,
  BadgeCheck,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  CircleAlert,
  Heart,
  LoaderCircle,
  Minus,
  Pencil,
  Plus,
  RotateCcw,
  ShieldCheck,
  ShoppingBag,
  Star,
  Trash2,
  Truck
} from "lucide-react";

import {
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";

import {
  Link,
  useNavigate,
  useParams,
} from "react-router-dom";

import {
  createProductReview,
  deleteProductReview,
  getProductReviews,
  getReviewEligibility,
  updateProductReview,
} from "../services/reviewService.js";

import {
  getProductBySlug,
} from "../services/productService";

import useAuthStore from "../store/authStore";
import useCartStore from "../store/cartStore";
import useWishlistStore from "../store/wishlistStore";

import {
  formatCurrency,
} from "../utils/currency";

/*
 * =====================================================
 * CONSTANTS
 * =====================================================
 */

const fallbackImage =
  "https://placehold.co/900x1200/171717/d4af37?text=ELEGANCE";

const EMPTY_DISTRIBUTION = {
  1: 0,
  2: 0,
  3: 0,
  4: 0,
  5: 0,
};

/*
 * =====================================================
 * PRODUCT HELPERS
 * =====================================================
 */

function calculateDiscount(
  price,
  compareAtPrice
) {
  const sellingPrice =
    Number(price);

  const originalPrice =
    Number(compareAtPrice);

  if (
    !Number.isFinite(
      sellingPrice
    ) ||
    !Number.isFinite(
      originalPrice
    ) ||
    originalPrice <=
      sellingPrice ||
    originalPrice <= 0
  ) {
    return 0;
  }

  return Math.round(
    ((originalPrice -
      sellingPrice) /
      originalPrice) *
      100
  );
}

function getVariantAvailableStock(
  variant
) {
  if (!variant) {
    return 0;
  }

  const availableStock =
    Number(
      variant.availableStock
    );

  if (
    Number.isFinite(
      availableStock
    )
  ) {
    return Math.max(
      availableStock,
      0
    );
  }

  return Math.max(
    Number(
      variant.stock || 0
    ) -
      Number(
        variant.reservedStock ||
          0
      ),
    0
  );
}

function normalizeProductId(
  productOrId
) {
  if (
    productOrId &&
    typeof productOrId ===
      "object"
  ) {
    return String(
      productOrId._id ||
        productOrId.id ||
        ""
    ).trim();
  }

  return String(
    productOrId || ""
  ).trim();
}

/*
 * =====================================================
 * REVIEW HELPERS
 * =====================================================
 */

function formatReviewDate(
  value
) {
  if (!value) {
    return "";
  }

  const date =
    new Date(value);

  if (
    Number.isNaN(
      date.getTime()
    )
  ) {
    return "";
  }

  return date.toLocaleDateString(
    "en-IN",
    {
      day: "numeric",
      month: "long",
      year: "numeric",
    }
  );
}

function ReviewStars({
  value = 0,
  size = 16,
}) {
  const rating =
    Number(value || 0);

  return (
    <div
      className="flex items-center gap-1"
      aria-label={`${rating} out of 5 stars`}
    >
      {[1, 2, 3, 4, 5].map(
        (star) => {
          const active =
            star <=
            Math.round(
              rating
            );

          return (
            <Star
              key={star}
              size={size}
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

function RatingInput({
  value,
  onChange,
  disabled = false,
}) {
  const [
    hoverRating,
    setHoverRating,
  ] = useState(0);

  const displayedRating =
    hoverRating ||
    Number(value || 0);

  return (
    <div className="flex flex-wrap gap-2">
      {[1, 2, 3, 4, 5].map(
        (star) => {
          const active =
            star <=
            displayedRating;

          return (
            <button
              key={star}
              type="button"
              disabled={
                disabled
              }
              onClick={() =>
                onChange(star)
              }
              onMouseEnter={() =>
                setHoverRating(
                  star
                )
              }
              onMouseLeave={() =>
                setHoverRating(
                  0
                )
              }
              className="transition hover:scale-110 disabled:cursor-not-allowed disabled:opacity-50"
              aria-label={`${star} star${
                star === 1
                  ? ""
                  : "s"
              }`}
              aria-pressed={
                Number(value) ===
                star
              }
            >
              <Star
                size={30}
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
            </button>
          );
        }
      )}
    </div>
  );
}

/*
 * =====================================================
 * PRODUCT SKELETON
 * =====================================================
 */

function ProductDetailsSkeleton() {
  return (
    <main className="bg-stone-50 px-6 py-12 lg:px-8">
      <div className="mx-auto max-w-7xl animate-pulse">
        <div className="h-4 w-64 rounded bg-neutral-200" />

        <div className="mt-10 grid gap-12 lg:grid-cols-2">
          <div className="aspect-[4/5] bg-neutral-200" />

          <div className="py-4">
            <div className="h-3 w-32 bg-neutral-200" />

            <div className="mt-6 h-14 w-4/5 bg-neutral-200" />

            <div className="mt-5 h-5 w-full bg-neutral-200" />

            <div className="mt-2 h-5 w-3/4 bg-neutral-200" />

            <div className="mt-8 h-8 w-44 bg-neutral-200" />

            <div className="mt-10 h-20 w-full bg-neutral-200" />

            <div className="mt-8 h-20 w-full bg-neutral-200" />

            <div className="mt-10 h-14 w-full bg-neutral-200" />
          </div>
        </div>
      </div>
    </main>
  );
}

/*
 * =====================================================
 * REVIEWS SECTION
 * =====================================================
 */

function ReviewsSection({
  productId,
  isAuthenticated,
  onRatingChange,
}) {
  const [
    page,
    setPage,
  ] = useState(1);

  const [
    reviewState,
    setReviewState,
  ] = useState({
    loading: true,

    error: "",

    reviews: [],

    ratingSummary: {
      average: 0,
      count: 0,

      distribution: {
        ...EMPTY_DISTRIBUTION,
      },
    },

    pagination: {
      page: 1,
      limit: 6,
      totalReviews: 0,
      totalPages: 1,
      hasPreviousPage: false,
      hasNextPage: false,
    },
  });

  const [
    eligibilityState,
    setEligibilityState,
  ] = useState({
    loading: false,
    error: "",
    data: null,
  });

  const [
    reviewForm,
    setReviewForm,
  ] = useState({
    rating: 0,
    title: "",
    comment: "",
  });

  const [
    editingReview,
    setEditingReview,
  ] = useState(false);

  const [
    actionState,
    setActionState,
  ] = useState({
    loading: false,
    deleting: false,
    error: "",
    success: "",
  });

  /*
   * ===================================================
   * LOAD PUBLIC REVIEWS
   * ===================================================
   */

  const loadReviews =
    useCallback(
      async (
        requestedPage = 1
      ) => {
        if (!productId) {
          return;
        }

        setReviewState(
          (current) => ({
            ...current,

            loading: true,
            error: "",
          })
        );

        try {
          const result =
            await getProductReviews(
              productId,
              {
                page:
                  requestedPage,

                limit: 6,
              }
            );

          const ratingSummary = {
            average:
              Number(
                result
                  ?.ratingSummary
                  ?.average ||
                  0
              ),

            count:
              Number(
                result
                  ?.ratingSummary
                  ?.count ||
                  0
              ),

            distribution: {
              ...EMPTY_DISTRIBUTION,

              ...(result
                ?.ratingSummary
                ?.distribution ||
                {}),
            },
          };

          setReviewState({
            loading: false,

            error: "",

            reviews:
              Array.isArray(
                result?.reviews
              )
                ? result.reviews
                : [],

            ratingSummary,

            pagination: {
              page:
                Number(
                  result
                    ?.pagination
                    ?.page
                ) ||
                requestedPage,

              limit:
                Number(
                  result
                    ?.pagination
                    ?.limit
                ) || 6,

              totalReviews:
                Number(
                  result
                    ?.pagination
                    ?.totalReviews
                ) || 0,

              totalPages:
                Math.max(
                  Number(
                    result
                      ?.pagination
                      ?.totalPages
                  ) || 1,
                  1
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

          onRatingChange?.(
            ratingSummary
          );
        } catch (error) {
          setReviewState(
            (current) => ({
              ...current,

              loading: false,

              error:
                error?.message ||
                "Reviews could not be loaded.",
            })
          );
        }
      },
      [
        productId,
        onRatingChange,
      ]
    );

  /*
   * ===================================================
   * LOAD CUSTOMER ELIGIBILITY
   * ===================================================
   */

  const loadEligibility =
    useCallback(
      async () => {
        if (
          !productId ||
          !isAuthenticated
        ) {
          setEligibilityState({
            loading: false,
            error: "",
            data: null,
          });

          return;
        }

        setEligibilityState(
          (current) => ({
            ...current,

            loading: true,
            error: "",
          })
        );

        try {
          const result =
            await getReviewEligibility(
              productId
            );

          setEligibilityState({
            loading: false,
            error: "",
            data:
              result || null,
          });
        } catch (error) {
          setEligibilityState({
            loading: false,

            error:
              error?.message ||
              "Review eligibility could not be checked.",

            data: null,
          });
        }
      },
      [
        productId,
        isAuthenticated,
      ]
    );

  /*
   * ===================================================
   * INITIAL / PAGE LOAD
   * ===================================================
   */

  useEffect(() => {
    loadReviews(page);
  }, [
    page,
    loadReviews,
  ]);

  useEffect(() => {
    loadEligibility();
  }, [
    loadEligibility,
  ]);

  /*
   * ===================================================
   * RESET FORM
   * ===================================================
   */

  function resetReviewForm() {
    setReviewForm({
      rating: 0,
      title: "",
      comment: "",
    });

    setEditingReview(
      false
    );
  }

  /*
   * ===================================================
   * EDIT
   * ===================================================
   */

  function beginEditReview() {
    const review =
      eligibilityState
        .data?.review;

    if (!review) {
      return;
    }

    setReviewForm({
      rating:
        Number(
          review.rating || 0
        ),

      title:
        review.title || "",

      comment:
        review.comment || "",
    });

    setEditingReview(
      true
    );

    setActionState({
      loading: false,
      deleting: false,
      error: "",
      success: "",
    });
  }

  /*
   * ===================================================
   * CREATE / UPDATE
   * ===================================================
   */

  async function handleReviewSubmit(
    event
  ) {
    event.preventDefault();

    if (
      actionState.loading ||
      actionState.deleting
    ) {
      return;
    }

    const rating =
      Number(
        reviewForm.rating
      );

    const title =
      String(
        reviewForm.title || ""
      ).trim();

    const comment =
      String(
        reviewForm.comment ||
          ""
      ).trim();

    if (
      !Number.isInteger(
        rating
      ) ||
      rating < 1 ||
      rating > 5
    ) {
      setActionState({
        loading: false,
        deleting: false,

        error:
          "Please select a rating from 1 to 5 stars.",

        success: "",
      });

      return;
    }

    if (
      title.length > 120
    ) {
      setActionState({
        loading: false,
        deleting: false,

        error:
          "Review title cannot exceed 120 characters.",

        success: "",
      });

      return;
    }

    if (
      comment.length < 10
    ) {
      setActionState({
        loading: false,
        deleting: false,

        error:
          "Please write at least 10 characters in your review.",

        success: "",
      });

      return;
    }

    if (
      comment.length > 1500
    ) {
      setActionState({
        loading: false,
        deleting: false,

        error:
          "Review cannot exceed 1500 characters.",

        success: "",
      });

      return;
    }

    setActionState({
      loading: true,
      deleting: false,
      error: "",
      success: "",
    });

    const wasEditing =
      editingReview;

    try {
      const existingReview =
        eligibilityState
          .data?.review;

      if (
        wasEditing &&
        existingReview?._id
      ) {
        await updateProductReview(
          existingReview._id,
          {
            rating,
            title,
            comment,
          }
        );
      } else {
        await createProductReview(
          productId,
          {
            rating,
            title,
            comment,
          }
        );
      }

      setPage(1);

      await Promise.all([
        loadReviews(1),
        loadEligibility(),
      ]);

      resetReviewForm();

      setActionState({
        loading: false,
        deleting: false,
        error: "",

        success:
          wasEditing
            ? "Your review has been updated successfully."
            : "Thank you. Your review has been published.",
      });
    } catch (error) {
      setActionState({
        loading: false,
        deleting: false,

        error:
          error?.message ||
          "Review could not be saved.",

        success: "",
      });
    }
  }

  /*
   * ===================================================
   * DELETE
   * ===================================================
   */

  async function handleDeleteReview() {
    const reviewId =
      eligibilityState
        .data?.review?._id;

    if (
      !reviewId ||
      actionState.deleting ||
      actionState.loading
    ) {
      return;
    }

    const confirmed =
      window.confirm(
        "Are you sure you want to delete your review?"
      );

    if (!confirmed) {
      return;
    }

    setActionState({
      loading: false,
      deleting: true,
      error: "",
      success: "",
    });

    try {
      await deleteProductReview(
        reviewId
      );

      setPage(1);

      await Promise.all([
        loadReviews(1),
        loadEligibility(),
      ]);

      resetReviewForm();

      setActionState({
        loading: false,
        deleting: false,
        error: "",

        success:
          "Your review has been deleted.",
      });
    } catch (error) {
      setActionState({
        loading: false,
        deleting: false,

        error:
          error?.message ||
          "Review could not be deleted.",

        success: "",
      });
    }
  }

  const ratingSummary =
    reviewState.ratingSummary;

  const existingReview =
    eligibilityState
      .data?.review;

  const canReview =
    Boolean(
      eligibilityState
        .data?.canReview
    );

  /*
   * ===================================================
   * RENDER
   * ===================================================
   */

  return (
    <section className="border-t border-neutral-200 bg-stone-50 px-6 py-16 lg:px-8 lg:py-20">
      <div className="mx-auto max-w-7xl">
        {/* HEADER */}

        <div className="flex flex-col justify-between gap-6 border-b border-neutral-200 pb-8 lg:flex-row lg:items-end">
          <div>
            <p className="text-xs font-semibold tracking-[0.25em] text-amber-700">
              CUSTOMER EXPERIENCE
            </p>

            <h2 className="mt-4 font-serif text-3xl text-neutral-950 sm:text-4xl">
              Reviews & Ratings
            </h2>

            <p className="mt-4 max-w-2xl leading-7 text-neutral-600">
              Experiences shared by customers who purchased and received this piece from ÉLÉGANCE.
            </p>
          </div>

          <div className="flex items-end gap-4">
            <span className="font-serif text-5xl text-neutral-950">
              {Number(
                ratingSummary.average ||
                  0
              ).toFixed(1)}
            </span>

            <div className="pb-1">
              <ReviewStars
                value={
                  ratingSummary.average
                }
                size={18}
              />

              <p className="mt-2 text-xs text-neutral-500">
                {
                  ratingSummary.count
                }{" "}
                verified{" "}
                {ratingSummary.count ===
                1
                  ? "review"
                  : "reviews"}
              </p>
            </div>
          </div>
        </div>

        <div className="mt-10 grid gap-10 lg:grid-cols-[320px_1fr]">
          {/* LEFT COLUMN */}

          <aside>
            {/* DISTRIBUTION */}

            <div className="border border-neutral-200 bg-white p-6">
              <h3 className="font-serif text-xl text-neutral-950">
                Rating overview
              </h3>

              <div className="mt-6 space-y-4">
                {[5, 4, 3, 2, 1].map(
                  (star) => {
                    const count =
                      Number(
                        ratingSummary
                          .distribution?.[
                          star
                        ] || 0
                      );

                    const total =
                      Number(
                        ratingSummary
                          .count || 0
                      );

                    const percentage =
                      total > 0
                        ? Math.round(
                            (count /
                              total) *
                              100
                          )
                        : 0;

                    return (
                      <div
                        key={star}
                        className="grid grid-cols-[40px_1fr_36px] items-center gap-3"
                      >
                        <span className="text-sm font-medium text-neutral-700">
                          {star}★
                        </span>

                        <div className="h-2 overflow-hidden rounded-full bg-neutral-200">
                          <div
                            className="h-full rounded-full bg-amber-500 transition-all duration-500"
                            style={{
                              width: `${percentage}%`,
                            }}
                          />
                        </div>

                        <span className="text-right text-xs text-neutral-500">
                          {count}
                        </span>
                      </div>
                    );
                  }
                )}
              </div>
            </div>

            {/* CUSTOMER REVIEW AREA */}

            <div className="mt-6 border border-neutral-200 bg-white p-6">
              <h3 className="font-serif text-xl text-neutral-950">
                Share your experience
              </h3>

              {/* GUEST */}

              {!isAuthenticated ? (
                <>
                  <p className="mt-4 text-sm leading-6 text-neutral-600">
                    Sign in to check whether your delivered purchase is eligible for a review.
                  </p>

                  <Link
                    to="/login"
                    className="mt-5 inline-flex bg-neutral-950 px-5 py-3 text-sm font-semibold text-white transition hover:bg-amber-800"
                  >
                    Sign in to review
                  </Link>
                </>
              ) : eligibilityState.loading ? (
                /* ELIGIBILITY LOADING */

                <div className="mt-5 flex items-center gap-3 text-sm text-neutral-500">
                  <LoaderCircle
                    size={18}
                    className="animate-spin"
                  />

                  Checking purchase eligibility...
                </div>
              ) : eligibilityState.error ? (
                /* ELIGIBILITY ERROR */

                <div className="mt-5 border border-red-200 bg-red-50 p-4 text-sm text-red-700">
                  <div className="flex items-start gap-2">
                    <CircleAlert
                      size={18}
                      className="mt-0.5 shrink-0"
                    />

                    <span>
                      {
                        eligibilityState.error
                      }
                    </span>
                  </div>
                </div>
              ) : existingReview &&
                !editingReview ? (
                /* EXISTING REVIEW */

                <div className="mt-5">
                  <div className="flex items-center gap-2 text-emerald-700">
                    <BadgeCheck
                      size={18}
                    />

                    <span className="text-sm font-semibold">
                      Verified Purchase
                    </span>
                  </div>

                  <div className="mt-4">
                    <ReviewStars
                      value={
                        existingReview.rating
                      }
                      size={18}
                    />
                  </div>

                  {existingReview.title && (
                    <p className="mt-4 font-semibold text-neutral-950">
                      {
                        existingReview.title
                      }
                    </p>
                  )}

                  <p className="mt-3 whitespace-pre-line text-sm leading-6 text-neutral-600">
                    {
                      existingReview.comment
                    }
                  </p>

                  <div className="mt-5 flex flex-wrap gap-3">
                    <button
                      type="button"
                      onClick={
                        beginEditReview
                      }
                      disabled={
                        actionState.deleting
                      }
                      className="flex items-center gap-2 border border-neutral-300 px-4 py-2.5 text-sm font-semibold text-neutral-700 transition hover:border-neutral-950 hover:text-neutral-950 disabled:opacity-50"
                    >
                      <Pencil
                        size={15}
                      />

                      Edit review
                    </button>

                    <button
                      type="button"
                      onClick={
                        handleDeleteReview
                      }
                      disabled={
                        actionState.deleting
                      }
                      className="flex items-center gap-2 border border-red-200 px-4 py-2.5 text-sm font-semibold text-red-700 transition hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {actionState.deleting ? (
                        <LoaderCircle
                          size={15}
                          className="animate-spin"
                        />
                      ) : (
                        <Trash2
                          size={15}
                        />
                      )}

                      {actionState.deleting
                        ? "Deleting..."
                        : "Delete"}
                    </button>
                  </div>
                </div>
              ) : canReview ||
                editingReview ? (
                /* CREATE / EDIT FORM */

                <form
                  onSubmit={
                    handleReviewSubmit
                  }
                  className="mt-5"
                >
                  <label className="block text-sm font-semibold text-neutral-900">
                    Your rating
                  </label>

                  <div className="mt-3">
                    <RatingInput
                      value={
                        reviewForm.rating
                      }
                      onChange={(
                        rating
                      ) =>
                        setReviewForm(
                          (
                            current
                          ) => ({
                            ...current,
                            rating,
                          })
                        )
                      }
                      disabled={
                        actionState.loading
                      }
                    />
                  </div>

                  <label className="mt-6 block">
                    <span className="text-sm font-semibold text-neutral-900">
                      Review title
                    </span>

                    <input
                      type="text"
                      value={
                        reviewForm.title
                      }
                      onChange={(
                        event
                      ) =>
                        setReviewForm(
                          (
                            current
                          ) => ({
                            ...current,

                            title:
                              event
                                .target
                                .value,
                          })
                        )
                      }
                      disabled={
                        actionState.loading
                      }
                      maxLength={120}
                      placeholder="Beautiful craftsmanship"
                      className="mt-2 h-12 w-full border border-neutral-300 bg-white px-4 text-sm outline-none transition focus:border-neutral-950 disabled:bg-neutral-100"
                    />

                    <span className="mt-2 block text-right text-xs text-neutral-400">
                      {
                        reviewForm.title
                          .length
                      }
                      /120
                    </span>
                  </label>

                  <label className="mt-5 block">
                    <span className="text-sm font-semibold text-neutral-900">
                      Your review
                    </span>

                    <textarea
                      value={
                        reviewForm.comment
                      }
                      onChange={(
                        event
                      ) =>
                        setReviewForm(
                          (
                            current
                          ) => ({
                            ...current,

                            comment:
                              event
                                .target
                                .value,
                          })
                        )
                      }
                      disabled={
                        actionState.loading
                      }
                      rows={6}
                      maxLength={1500}
                      placeholder="Tell other customers about the quality, fit, craftsmanship and your experience..."
                      className="mt-2 w-full resize-none border border-neutral-300 bg-white p-4 text-sm leading-6 outline-none transition focus:border-neutral-950 disabled:bg-neutral-100"
                    />

                    <span className="mt-2 block text-right text-xs text-neutral-400">
                      {
                        reviewForm
                          .comment
                          .length
                      }
                      /1500
                    </span>
                  </label>

                  {actionState.error && (
                    <div className="mt-4 border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                      {
                        actionState.error
                      }
                    </div>
                  )}

                  <div className="mt-5 flex flex-wrap gap-3">
                    <button
                      type="submit"
                      disabled={
                        actionState.loading
                      }
                      className="flex items-center justify-center gap-2 bg-neutral-950 px-6 py-3 text-sm font-semibold text-white transition hover:bg-amber-800 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {actionState.loading && (
                        <LoaderCircle
                          size={16}
                          className="animate-spin"
                        />
                      )}

                      {actionState.loading
                        ? editingReview
                          ? "Updating..."
                          : "Publishing..."
                        : editingReview
                          ? "Update review"
                          : "Publish review"}
                    </button>

                    {editingReview && (
                      <button
                        type="button"
                        onClick={
                          resetReviewForm
                        }
                        disabled={
                          actionState.loading
                        }
                        className="border border-neutral-300 px-5 py-3 text-sm font-semibold text-neutral-700 transition hover:border-neutral-950 disabled:opacity-50"
                      >
                        Cancel
                      </button>
                    )}
                  </div>
                </form>
              ) : (
                /* NOT ELIGIBLE */

                <div className="mt-5 border border-neutral-200 bg-stone-50 p-4">
                  <div className="flex items-start gap-3">
                    <ShieldCheck
                      size={19}
                      className="mt-0.5 shrink-0 text-amber-700"
                    />

                    <p className="text-sm leading-6 text-neutral-600">
                      You can review this product after an order containing it has been delivered to you.
                    </p>
                  </div>
                </div>
              )}

              {actionState.success && (
                <div className="mt-5 flex items-start gap-2 border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800">
                  <CheckCircle2
                    size={18}
                    className="mt-0.5 shrink-0"
                  />

                  <span>
                    {
                      actionState.success
                    }
                  </span>
                </div>
              )}

              {actionState.error &&
                existingReview &&
                !editingReview && (
                  <div className="mt-5 border border-red-200 bg-red-50 p-4 text-sm text-red-700">
                    {
                      actionState.error
                    }
                  </div>
                )}
            </div>
          </aside>

          {/* RIGHT COLUMN — PUBLIC REVIEWS */}

          <div>
            {reviewState.loading ? (
              <div className="flex min-h-80 items-center justify-center border border-neutral-200 bg-white">
                <div className="text-center">
                  <LoaderCircle
                    size={30}
                    className="mx-auto animate-spin text-amber-700"
                  />

                  <p className="mt-4 text-sm text-neutral-500">
                    Loading customer reviews...
                  </p>
                </div>
              </div>
            ) : reviewState.error ? (
              <div className="border border-red-200 bg-red-50 p-6">
                <CircleAlert
                  className="text-red-700"
                />

                <h3 className="mt-4 font-semibold text-red-900">
                  Reviews could not be loaded
                </h3>

                <p className="mt-2 text-sm leading-6 text-red-700">
                  {
                    reviewState.error
                  }
                </p>

                <button
                  type="button"
                  onClick={() =>
                    loadReviews(
                      page
                    )
                  }
                  className="mt-5 border border-red-300 px-4 py-2 text-sm font-semibold text-red-800"
                >
                  Try again
                </button>
              </div>
            ) : reviewState.reviews
                .length === 0 ? (
              <div className="border border-neutral-200 bg-white px-6 py-16 text-center">
                <Star
                  size={36}
                  className="mx-auto text-neutral-300"
                />

                <h3 className="mt-5 font-serif text-2xl text-neutral-950">
                  No reviews yet
                </h3>

                <p className="mx-auto mt-3 max-w-lg leading-7 text-neutral-500">
                  There are no customer reviews for this product yet. The first verified buyer can start the conversation.
                </p>
              </div>
            ) : (
              <div className="space-y-5">
                {reviewState.reviews.map(
                  (review) => (
                    <article
                      key={
                        review._id
                      }
                      className="border border-neutral-200 bg-white p-6 sm:p-7"
                    >
                      <div className="flex flex-col justify-between gap-4 sm:flex-row">
                        <div>
                          <ReviewStars
                            value={
                              review.rating
                            }
                            size={18}
                          />

                          {review.title && (
                            <h3 className="mt-3 font-serif text-xl text-neutral-950">
                              {
                                review.title
                              }
                            </h3>
                          )}
                        </div>

                        <p className="text-xs text-neutral-400">
                          {formatReviewDate(
                            review.createdAt
                          )}
                        </p>
                      </div>

                      <p className="mt-5 whitespace-pre-line leading-7 text-neutral-600">
                        {
                          review.comment
                        }
                      </p>

                      <div className="mt-6 flex flex-wrap items-center gap-3 border-t border-neutral-100 pt-5">
                        <span className="text-sm font-semibold text-neutral-900">
                          {review.user
                            ?.name ||
                            "ÉLÉGANCE Customer"}
                        </span>

                        {review.verifiedPurchase && (
                          <span className="flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
                            <BadgeCheck
                              size={15}
                            />

                            Verified Purchase
                          </span>
                        )}
                      </div>
                    </article>
                  )
                )}

                {/* PAGINATION */}

                {reviewState.pagination
                  .totalPages >
                  1 && (
                  <div className="flex items-center justify-between gap-4 border-t border-neutral-200 pt-6">
                    <button
                      type="button"
                      disabled={
                        !reviewState
                          .pagination
                          .hasPreviousPage ||
                        reviewState.loading
                      }
                      onClick={() => {
                        setPage(
                          (current) =>
                            Math.max(
                              current -
                                1,
                              1
                            )
                        );

                        window.scrollTo({
                          top:
                            document
                              .documentElement
                              .scrollHeight -
                            1000,

                          behavior:
                            "smooth",
                        });
                      }}
                      className="border border-neutral-300 px-4 py-2.5 text-sm font-semibold text-neutral-700 transition hover:border-neutral-950 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      Previous
                    </button>

                    <p className="text-center text-sm text-neutral-500">
                      Page{" "}
                      {
                        reviewState
                          .pagination
                          .page
                      }{" "}
                      of{" "}
                      {
                        reviewState
                          .pagination
                          .totalPages
                      }
                    </p>

                    <button
                      type="button"
                      disabled={
                        !reviewState
                          .pagination
                          .hasNextPage ||
                        reviewState.loading
                      }
                      onClick={() =>
                        setPage(
                          (current) =>
                            current +
                            1
                        )
                      }
                      className="border border-neutral-300 px-4 py-2.5 text-sm font-semibold text-neutral-700 transition hover:border-neutral-950 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      Next
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

/*
 * =====================================================
 * PRODUCT DETAILS
 * =====================================================
 */

function ProductDetails() {
  const {
    slug,
  } = useParams();

  const navigate =
    useNavigate();

  /*
   * ===================================================
   * PRODUCT STATE
   * ===================================================
   */

  const [
    product,
    setProduct,
  ] = useState(null);

  const [
    status,
    setStatus,
  ] = useState({
    loading: true,
    error: "",
  });

  const [
    selectedColorSlug,
    setSelectedColorSlug,
  ] = useState("");

  const [
    selectedSize,
    setSelectedSize,
  ] = useState("");

  const [
    quantity,
    setQuantity,
  ] = useState(1);

  const [
    activeImageIndex,
    setActiveImageIndex,
  ] = useState(0);

  const [
    notice,
    setNotice,
  ] = useState("");

  /*
   * ===================================================
   * CART
   * ===================================================
   */

  const addItem =
    useCartStore(
      (state) =>
        state.addItem
    );

  /*
   * ===================================================
   * WISHLIST
   * ===================================================
   */

  const wishlistItems =
    useWishlistStore(
      (state) =>
        state.items
    );

  const toggleItem =
    useWishlistStore(
      (state) =>
        state.toggleItem
    );

  const pendingProductIds =
    useWishlistStore(
      (state) =>
        state.pendingProductIds
    );

  /*
   * ===================================================
   * AUTH
   * ===================================================
   */

  const token =
    useAuthStore(
      (state) =>
        state.token
    );

  const storedAuthentication =
    useAuthStore(
      (state) =>
        state.isAuthenticated
    );

  const isAuthenticated =
    Boolean(
      token ||
        storedAuthentication
    );

  /*
   * ===================================================
   * PRODUCT LOAD
   * ===================================================
   */

  useEffect(() => {
    let componentActive =
      true;

    async function loadProduct() {
      setStatus({
        loading: true,
        error: "",
      });

      setProduct(null);

      setNotice("");

      setQuantity(1);

      setActiveImageIndex(
        0
      );

      setSelectedColorSlug(
        ""
      );

      setSelectedSize("");

      try {
        const productData =
          await getProductBySlug(
            slug
          );

        if (
          !componentActive
        ) {
          return;
        }

        setProduct(
          productData
        );

        const variants =
          Array.isArray(
            productData?.variants
          )
            ? productData.variants
            : [];

        const preferredVariant =
          variants.find(
            (variant) =>
              getVariantAvailableStock(
                variant
              ) > 0
          ) ||
          variants[0];

        setSelectedColorSlug(
          preferredVariant
            ?.color?.slug ||
            ""
        );

        setSelectedSize(
          preferredVariant
            ?.size || ""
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

        console.error(
          "Product loading failed:",
          error
        );

        setStatus({
          loading: false,

          error:
            error?.response
              ?.data?.message ||
            error?.message ||
            "This product could not be loaded.",
        });
      }
    }

    loadProduct();

    window.scrollTo({
      top: 0,
      behavior: "smooth",
    });

    return () => {
      componentActive =
        false;
    };
  }, [slug]);

  /*
   * ===================================================
   * VARIANTS
   * ===================================================
   */

  const variants =
    useMemo(
      () =>
        Array.isArray(
          product?.variants
        )
          ? product.variants
          : [],
      [product]
    );

  const availableColors =
    useMemo(() => {
      const colors =
        new Map();

      for (
        const variant of
        variants
      ) {
        const colorSlug =
          String(
            variant?.color
              ?.slug || ""
          ).trim();

        if (!colorSlug) {
          continue;
        }

        const variantStock =
          getVariantAvailableStock(
            variant
          );

        const currentColor =
          colors.get(
            colorSlug
          );

        if (
          currentColor
        ) {
          currentColor.availableStock +=
            variantStock;

          currentColor.variantCount +=
            1;

          if (
            variantStock > 0
          ) {
            currentColor.hasAvailableVariant =
              true;
          }

          continue;
        }

        colors.set(
          colorSlug,
          {
            ...variant.color,

            availableStock:
              variantStock,

            variantCount:
              1,

            hasAvailableVariant:
              variantStock >
              0,
          }
        );
      }

      return [
        ...colors.values(),
      ];
    }, [variants]);

  const selectedColorVariants =
    useMemo(
      () =>
        variants.filter(
          (variant) =>
            variant?.color
              ?.slug ===
            selectedColorSlug
        ),
      [
        variants,
        selectedColorSlug,
      ]
    );

  const selectedVariant =
    useMemo(
      () =>
        selectedColorVariants.find(
          (variant) =>
            variant.size ===
            selectedSize
        ) || null,
      [
        selectedColorVariants,
        selectedSize,
      ]
    );

  /*
   * ===================================================
   * GALLERY
   * ===================================================
   */

  const gallery =
    useMemo(() => {
      if (!product) {
        return [];
      }

      /*
       * -------------------------------------------------
       * VARIANT / COLOUR-SPECIFIC GALLERY
       * -------------------------------------------------
       *
       * When the selected colour has its own images,
       * those images become the gallery.
       *
       * Product-level media is only the fallback.
       * This makes selecting Maroon immediately show
       * Maroon photographs instead of keeping the
       * generic product hero image first.
       */

      const variantImages =
        [];

      const prioritizedVariants =
        selectedVariant
          ? [
              selectedVariant,

              ...selectedColorVariants.filter(
                (variant) =>
                  variant._id !==
                  selectedVariant._id
              ),
            ]
          : selectedColorVariants;

      for (
        const variant of
        prioritizedVariants
      ) {
        for (
          const variantImage of
          variant?.images || []
        ) {
          if (
            variantImage?.url
          ) {
            variantImages.push({
              url:
                variantImage.url,

              alt:
                variantImage.alt ||
                `${product.name} ${variant?.color?.name || ""}`.trim(),
            });
          }
        }
      }

      const uniqueVariantImages =
        new Map();

      for (
        const image of
        variantImages
      ) {
        if (
          image?.url &&
          !uniqueVariantImages.has(
            image.url
          )
        ) {
          uniqueVariantImages.set(
            image.url,
            image
          );
        }
      }

      if (
        uniqueVariantImages.size >
        0
      ) {
        return [
          ...uniqueVariantImages.values(),
        ];
      }

      /*
       * -------------------------------------------------
       * PRODUCT-LEVEL FALLBACK GALLERY
       * -------------------------------------------------
       */

      const productImages =
        [];

      if (
        product
          .primaryImage?.url
      ) {
        productImages.push({
          url:
            product
              .primaryImage
              .url,

          alt:
            product
              .primaryImage
              .alt ||
            product.name,
        });
      }

      const sortedMedia = [
        ...(Array.isArray(
          product.media
        )
          ? product.media
          : []),
      ].sort(
        (
          first,
          second
        ) => {
          if (
            first?.isPrimary &&
            !second?.isPrimary
          ) {
            return -1;
          }

          if (
            !first?.isPrimary &&
            second?.isPrimary
          ) {
            return 1;
          }

          return (
            Number(
              first
                ?.displayOrder ||
                0
            ) -
            Number(
              second
                ?.displayOrder ||
                0
            )
          );
        }
      );

      for (
        const mediaItem of
        sortedMedia
      ) {
        if (
          mediaItem?.type ===
            "image" &&
          mediaItem?.url
        ) {
          productImages.push({
            url:
              mediaItem.url,

            alt:
              mediaItem.alt ||
              product.name,
          });
        }
      }

      const uniqueProductImages =
        new Map();

      for (
        const image of
        productImages
      ) {
        if (
          image?.url &&
          !uniqueProductImages.has(
            image.url
          )
        ) {
          uniqueProductImages.set(
            image.url,
            image
          );
        }
      }

      const finalImages = [
        ...uniqueProductImages.values(),
      ];

      if (
        finalImages.length ===
        0
      ) {
        finalImages.push({
          url:
            fallbackImage,

          alt:
            product.name,
        });
      }

      return finalImages;
    }, [
      product,
      selectedVariant,
      selectedColorVariants,
    ]);
  /*
   * ===================================================
   * REVIEW → PRODUCT HEADER SYNC
   * ===================================================
   */

  const handleRatingChange =
    useCallback(
      (ratingSummary) => {
        setProduct(
          (currentProduct) => {
            if (
              !currentProduct
            ) {
              return currentProduct;
            }

            return {
              ...currentProduct,

              ratings: {
                ...currentProduct
                  .ratings,

                average:
                  Number(
                    ratingSummary
                      ?.average ||
                      0
                  ),

                count:
                  Number(
                    ratingSummary
                      ?.count || 0
                  ),
              },
            };
          }
        );
      },
      []
    );

  /*
   * ===================================================
   * LOADING
   * ===================================================
   */

  if (status.loading) {
    return (
      <ProductDetailsSkeleton />
    );
  }

  /*
   * ===================================================
   * PRODUCT ERROR
   * ===================================================
   */

  if (
    status.error ||
    !product
  ) {
    return (
      <main className="flex min-h-[70vh] items-center justify-center bg-stone-50 px-6 py-20">
        <div className="max-w-xl text-center">
          <CircleAlert
            size={46}
            className="mx-auto text-red-700"
          />

          <p className="mt-6 text-xs tracking-[0.3em] text-amber-700">
            PRODUCT UNAVAILABLE
          </p>

          <h1 className="mt-4 font-serif text-4xl text-neutral-950">
            Product could not be displayed
          </h1>

          <p className="mt-5 leading-7 text-neutral-600">
            {status.error}
          </p>

          <Link
            to="/"
            className="mt-8 inline-flex items-center gap-2 bg-neutral-950 px-7 py-4 text-sm font-semibold text-white"
          >
            <ArrowLeft
              size={18}
            />

            Return home
          </Link>
        </div>
      </main>
    );
  }

  /*
   * ===================================================
   * SAFE PRODUCT VALUES
   * ===================================================
   */

  const productId =
    normalizeProductId(
      product
    );

  const availableStock =
    getVariantAvailableStock(
      selectedVariant
    );

  /*
   * Do not use || for variant prices.
   *
   * A compareAtPrice of 0 intentionally means
   * "this exact variant is not on sale".
   * Falling back to the product-level summary
   * could otherwise show a false discount from
   * another variant.
   */
  const selectedVariantPrice =
    selectedVariant
      ? Number(
          selectedVariant.price
        )
      : Number.NaN;

  const currentPrice =
    Number.isFinite(
      selectedVariantPrice
    )
      ? Math.max(
          selectedVariantPrice,
          0
        )
      : Math.max(
          Number(
            product.pricing
              ?.minPrice ??
              0
          ) || 0,
          0
        );

  const selectedCompareAtPrice =
    selectedVariant
      ? Number(
          selectedVariant
            .compareAtPrice ??
            0
        )
      : Number.NaN;

  const compareAtPrice =
    selectedVariant
      ? Number.isFinite(
          selectedCompareAtPrice
        )
        ? Math.max(
            selectedCompareAtPrice,
            0
          )
        : 0
      : Math.max(
          Number(
            product.pricing
              ?.compareAtPrice ??
              0
          ) || 0,
          0
        );

  const lowStockThreshold =
    Math.max(
      Number(
        selectedVariant
          ?.lowStockThreshold ??
          5
      ) || 0,
      0
    );

  const discountPercentage =
    calculateDiscount(
      currentPrice,
      compareAtPrice
    );

  const rating =
    Number(
      product.ratings
        ?.average || 0
    );

  const ratingCount =
    Number(
      product.ratings
        ?.count || 0
    );

  const safeWishlistItems =
    Array.isArray(
      wishlistItems
    )
      ? wishlistItems
      : [];

  const safePendingIds =
    Array.isArray(
      pendingProductIds
    )
      ? pendingProductIds
      : [];

  const isWishlisted =
    Boolean(productId) &&
    safeWishlistItems.some(
      (item) =>
        normalizeProductId(
          item
        ) === productId
    );

  const isWishlistUpdating =
    Boolean(productId) &&
    safePendingIds.includes(
      productId
    );

  const currentImage =
    gallery[
      activeImageIndex
    ] ||
    gallery[0];

  /*
   * ===================================================
   * VARIANT ACTIONS
   * ===================================================
   */

  function selectColor(
    colorSlug
  ) {
    const matchingVariants =
      variants.filter(
        (variant) =>
          variant?.color
            ?.slug ===
          colorSlug
      );

    if (
      matchingVariants.length ===
      0
    ) {
      return;
    }

    /*
     * Keep the customer's current size when
     * the same size exists and is available
     * in the newly selected colour.
     */
    const sameSizeVariant =
      matchingVariants.find(
        (variant) =>
          variant.size ===
            selectedSize &&
          getVariantAvailableStock(
            variant
          ) > 0
      );

    const preferredVariant =
      sameSizeVariant ||
      matchingVariants.find(
        (variant) =>
          getVariantAvailableStock(
            variant
          ) > 0
      ) ||
      matchingVariants[0];

    setSelectedColorSlug(
      colorSlug
    );

    setSelectedSize(
      preferredVariant
        ?.size || ""
    );

    setActiveImageIndex(
      0
    );

    setQuantity(1);

    setNotice("");
  }

  function selectSize(
    size
  ) {
    const matchingVariant =
      selectedColorVariants.find(
        (variant) =>
          variant.size === size
      );

    if (
      !matchingVariant ||
      getVariantAvailableStock(
        matchingVariant
      ) <= 0
    ) {
      return;
    }

    setSelectedSize(
      size
    );

    setActiveImageIndex(
      0
    );

    setQuantity(1);

    setNotice("");
  }

  /*
   * ===================================================
   * QUANTITY
   * ===================================================
   */

  function increaseQuantity() {
    if (
      availableStock <= 0
    ) {
      return;
    }

    setQuantity(
      (currentQuantity) =>
        Math.min(
          currentQuantity +
            1,

          availableStock
        )
    );
  }

  function decreaseQuantity() {
    setQuantity(
      (currentQuantity) =>
        Math.max(
          currentQuantity -
            1,

          1
        )
    );
  }

  /*
   * ===================================================
   * GALLERY
   * ===================================================
   */

  function showPreviousImage() {
    if (
      gallery.length <= 1
    ) {
      return;
    }

    setActiveImageIndex(
      (currentIndex) =>
        (currentIndex -
          1 +
          gallery.length) %
        gallery.length
    );
  }

  function showNextImage() {
    if (
      gallery.length <= 1
    ) {
      return;
    }

    setActiveImageIndex(
      (currentIndex) =>
        (currentIndex +
          1) %
        gallery.length
    );
  }

  /*
   * ===================================================
   * ADD TO CART
   * ===================================================
   */

  function handleAddToCart() {
    if (
      !selectedVariant
    ) {
      setNotice(
        "Please select a colour and size."
      );

      return;
    }

    if (
      availableStock <= 0
    ) {
      setNotice(
        "This selected variant is currently out of stock."
      );

      return;
    }

    addItem(
      product,
      selectedVariant,
      quantity
    );

    setNotice(
      `${quantity} item${
        quantity > 1
          ? "s"
          : ""
      } added to your shopping bag.`
    );
  }

  /*
   * ===================================================
   * WISHLIST
   * ===================================================
   */

  async function handleWishlistToggle() {
    if (
      !productId ||
      isWishlistUpdating
    ) {
      return;
    }

    if (
      !isAuthenticated
    ) {
      navigate(
        "/login"
      );

      return;
    }

    try {
      await toggleItem(
        product
      );
    } catch (error) {
      console.error(
        "Wishlist update failed:",
        error
      );

      setNotice(
        error?.message ||
          "Wishlist could not be updated."
      );
    }
  }

  /*
   * ===================================================
   * RENDER
   * ===================================================
   */

  return (
    <main className="bg-stone-50">
      {/* BREADCRUMB */}

      <section className="border-b border-neutral-200 bg-white px-6 py-4 lg:px-8">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-2 text-xs text-neutral-500">
          <Link
            to="/"
            className="transition hover:text-amber-700"
          >
            Home
          </Link>

          <span>/</span>

          <Link
            to={
              product
                .primaryCategory
                ?.path ||
              "/products"
            }
            className="transition hover:text-amber-700"
          >
            {product
              .primaryCategory
              ?.name ||
              "Products"}
          </Link>

          <span>/</span>

          <span className="text-neutral-900">
            {product.name}
          </span>
        </div>
      </section>

      {/* PRODUCT HERO */}

      <section className="px-6 py-12 lg:px-8 lg:py-16">
        <div className="mx-auto grid max-w-7xl gap-12 lg:grid-cols-[minmax(0,1.15fr)_minmax(360px,0.85fr)] xl:gap-16">
          {/* GALLERY */}

          <div className={`grid min-w-0 content-start gap-5 ${
            gallery.length > 1
            ? "sm:grid-cols-[90px_minmax(0,1fr)]"
            : "grid-cols-1"
          }`}>
            {gallery.length >
              1 && (
              <div className="order-2 flex gap-3 overflow-x-auto sm:order-1 sm:flex-col">
                {gallery.map(
                  (
                    image,
                    index
                  ) => (
                    <button
                      key={`${image.url}-${index}`}
                      type="button"
                      onClick={() =>
                        setActiveImageIndex(
                          index
                        )
                      }
                      className={`h-24 w-20 shrink-0 overflow-hidden border-2 transition sm:h-28 sm:w-full ${
                        index ===
                        activeImageIndex
                          ? "border-amber-700"
                          : "border-transparent hover:border-neutral-300"
                      }`}
                      aria-label={`View product image ${
                        index + 1
                      }`}
                    >
                      <img
                        src={
                          image.url
                        }
                        alt={
                          image.alt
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
                    </button>
                  )
                )}
              </div>
            )}

            <div className="relative order-1 overflow-hidden bg-neutral-200 sm:order-2">
              <div className="aspect-[4/5]">
                <img
                  src={
                    currentImage
                      ?.url ||
                    fallbackImage
                  }
                  alt={
                    currentImage
                      ?.alt ||
                    product.name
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

              {/* PRODUCT BADGES */}

              <div className="absolute left-5 top-5 flex flex-col gap-2">
                {product.isNewArrival && (
                  <span className="bg-white px-3 py-2 text-[10px] font-semibold tracking-[0.16em]">
                    NEW ARRIVAL
                  </span>
                )}

                {product
                  .isLimitedEdition && (
                  <span className="bg-neutral-950 px-3 py-2 text-[10px] font-semibold tracking-[0.16em] text-white">
                    LIMITED EDITION
                  </span>
                )}
              </div>

              {/* IMAGE NAVIGATION */}

              {gallery.length >
                1 && (
                <>
                  <button
                    type="button"
                    onClick={
                      showPreviousImage
                    }
                    className="absolute left-4 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 shadow-md transition hover:bg-white"
                    aria-label="Previous product image"
                  >
                    <ChevronLeft
                      size={20}
                    />
                  </button>

                  <button
                    type="button"
                    onClick={
                      showNextImage
                    }
                    className="absolute right-4 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 shadow-md transition hover:bg-white"
                    aria-label="Next product image"
                  >
                    <ChevronRight
                      size={20}
                    />
                  </button>
                </>
              )}
            </div>
          </div>

          {/* PRODUCT INFORMATION */}

          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.25em] text-amber-700">
              {product.brand
                ?.name ||
                "ÉLÉGANCE"}
            </p>

            <h1 className="mt-4 font-serif text-4xl leading-tight text-neutral-950 sm:text-5xl">
              {product.name}
            </h1>

            {product
              .fashionCollection
              ?.name && (
              <p className="mt-3 text-sm text-neutral-500">
                From the{" "}
                <span className="font-medium text-neutral-800">
                  {
                    product
                      .fashionCollection
                      .name
                  }
                </span>{" "}
                collection
              </p>
            )}

            {/* RATING */}

            <div className="mt-5 flex flex-wrap items-center gap-4">
              {rating > 0 ? (
                <div className="flex items-center gap-3">
                  <ReviewStars
                    value={
                      rating
                    }
                    size={17}
                  />

                  <span className="font-semibold">
                    {rating.toFixed(
                      1
                    )}
                  </span>

                  <span className="text-sm text-neutral-500">
                    {ratingCount}{" "}
                    verified{" "}
                    {ratingCount ===
                    1
                      ? "review"
                      : "reviews"}
                  </span>
                </div>
              ) : (
                <span className="text-sm text-neutral-500">
                  No reviews yet
                </span>
              )}

              {product
                .isBestSeller && (
                <span className="bg-amber-100 px-3 py-1.5 text-xs font-semibold text-amber-900">
                  BEST SELLER
                </span>
              )}
            </div>

            {/* DESCRIPTION */}

            <p className="mt-7 text-base leading-8 text-neutral-600">
              {
                product.shortDescription
              }
            </p>

            {/* PRICE */}

            <div className="mt-8 flex flex-wrap items-center gap-3 border-y border-neutral-200 py-6">
              <span className="text-3xl font-semibold text-neutral-950">
                {formatCurrency(
                  currentPrice
                )}
              </span>

              {compareAtPrice >
                currentPrice && (
                <span className="text-lg text-neutral-400 line-through">
                  {formatCurrency(
                    compareAtPrice
                  )}
                </span>
              )}

              {discountPercentage >
                0 && (
                <span className="bg-red-100 px-3 py-1.5 text-sm font-semibold text-red-800">
                  {
                    discountPercentage
                  }
                  % OFF
                </span>
              )}

              <p className="w-full text-xs text-neutral-500">
                Inclusive of applicable taxes
              </p>
            </div>

            {/* COLOUR */}

            <div className="mt-8">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-neutral-950">
                  Colour
                </h2>

                <p className="text-sm text-neutral-500">
                  {selectedVariant
                    ?.color?.name ||
                    "Select colour"}
                </p>
              </div>

              <div className="mt-4 flex flex-wrap gap-3">
                {availableColors.map(
                  (color) => {
                    const isSelected =
                      selectedColorSlug ===
                      color.slug;

                    const isOutOfStock =
                      !color.hasAvailableVariant;

                    return (
                      <button
                        key={
                          color.slug
                        }
                        type="button"
                        disabled={
                          isOutOfStock
                        }
                        onClick={() =>
                          selectColor(
                            color.slug
                          )
                        }
                        className={`relative flex h-12 w-12 items-center justify-center rounded-full border-2 transition ${
                          isSelected
                            ? "border-neutral-950"
                            : isOutOfStock
                              ? "cursor-not-allowed border-neutral-200 opacity-40"
                              : "border-neutral-200 hover:border-neutral-500"
                        }`}
                        title={
                          isOutOfStock
                            ? `${color.name} is sold out`
                            : `${color.name} · ${color.availableStock} available`
                        }
                        aria-label={
                          isOutOfStock
                            ? `${color.name}, sold out`
                            : `Select ${color.name}`
                        }
                        aria-pressed={
                          isSelected
                        }
                      >
                        <span
                          className="h-9 w-9 rounded-full border border-black/10"
                          style={{
                            backgroundColor:
                              color.hex ||
                              "#d6d3d1",
                          }}
                        />

                        {isSelected && (
                          <Check
                            size={16}
                            className="absolute text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.8)]"
                          />
                        )}
                      </button>
                    );
                  }
                )}
              </div>
            </div>

            {/* SIZE */}

            <div className="mt-8">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-neutral-950">
                  Select size
                </h2>

                <button
                  type="button"
                  className="text-xs font-semibold text-amber-700 underline underline-offset-4"
                >
                  Size guide
                </button>
              </div>

              <div className="mt-4 flex flex-wrap gap-3">
                {selectedColorVariants.map(
                  (variant) => {
                    const variantStock =
                      getVariantAvailableStock(
                        variant
                      );

                    const isSelected =
                      selectedSize ===
                      variant.size;

                    const isOutOfStock =
                      variantStock <=
                      0;

                    return (
                      <button
                        key={
                          variant._id
                        }
                        type="button"
                        disabled={
                          isOutOfStock
                        }
                        onClick={() =>
                          selectSize(
                            variant.size
                          )
                        }
                        className={`relative min-w-14 border px-4 py-3 text-sm font-semibold transition ${
                          isSelected
                            ? "border-neutral-950 bg-neutral-950 text-white"
                            : isOutOfStock
                              ? "cursor-not-allowed border-neutral-200 bg-neutral-100 text-neutral-400 line-through"
                              : "border-neutral-300 bg-white text-neutral-900 hover:border-neutral-950"
                        }`}
                        title={
                          isOutOfStock
                            ? `${variant.size} is sold out`
                            : `${variant.size} · ${variantStock} available`
                        }
                        aria-pressed={
                          isSelected
                        }
                      >
                        {
                          variant.size
                        }
                      </button>
                    );
                  }
                )}
              </div>
            </div>

            {/* STOCK */}

            <div className="mt-6">
              {selectedVariant ? (
                availableStock >
                0 ? (
                  <div>
                    <p
                      className={`text-sm font-medium ${
                        availableStock <=
                        lowStockThreshold
                          ? "text-red-700"
                          : "text-emerald-700"
                      }`}
                    >
                      {availableStock <=
                      lowStockThreshold
                        ? `Only ${availableStock} left in stock`
                        : "In stock and ready to ship"}
                    </p>

                    {selectedVariant
                      ?.sku && (
                      <p className="mt-2 text-xs text-neutral-400">
                        SKU:{" "}
                        {
                          selectedVariant.sku
                        }
                      </p>
                    )}
                  </div>
                ) : (
                  <div>
                    <p className="text-sm font-medium text-red-700">
                      Selected size is currently out of stock
                    </p>

                    {selectedVariant
                      ?.sku && (
                      <p className="mt-2 text-xs text-neutral-400">
                        SKU:{" "}
                        {
                          selectedVariant.sku
                        }
                      </p>
                    )}
                  </div>
                )
              ) : (
                <p className="text-sm text-neutral-500">
                  Select a colour and size
                </p>
              )}
            </div>

            {/* CART + WISHLIST */}

            <div className="mt-8 flex flex-col gap-4 sm:flex-row">
              {/* QUANTITY */}

              <div className="flex h-14 items-center justify-between border border-neutral-300 bg-white sm:w-36">
                <button
                  type="button"
                  onClick={
                    decreaseQuantity
                  }
                  disabled={
                    quantity <= 1
                  }
                  className="flex h-full w-12 items-center justify-center transition hover:bg-neutral-100 disabled:cursor-not-allowed disabled:text-neutral-300"
                  aria-label="Decrease quantity"
                >
                  <Minus
                    size={18}
                  />
                </button>

                <span className="font-semibold">
                  {quantity}
                </span>

                <button
                  type="button"
                  onClick={
                    increaseQuantity
                  }
                  disabled={
                    quantity >=
                      availableStock ||
                    availableStock <=
                      0
                  }
                  className="flex h-full w-12 items-center justify-center transition hover:bg-neutral-100 disabled:cursor-not-allowed disabled:text-neutral-300"
                  aria-label="Increase quantity"
                >
                  <Plus
                    size={18}
                  />
                </button>
              </div>

              {/* ADD TO CART */}

              <button
                type="button"
                onClick={
                  handleAddToCart
                }
                disabled={
                  !selectedVariant ||
                  availableStock <=
                    0
                }
                className="flex h-14 flex-1 items-center justify-center gap-3 bg-neutral-950 px-8 text-sm font-semibold tracking-wide text-white transition hover:bg-amber-800 disabled:cursor-not-allowed disabled:bg-neutral-300"
              >
                <ShoppingBag
                  size={19}
                />

                Add to shopping bag
              </button>

              {/* WISHLIST */}

              <button
                type="button"
                onClick={
                  handleWishlistToggle
                }
                disabled={
                  isWishlistUpdating
                }
                className={`flex h-14 w-full items-center justify-center border transition disabled:cursor-wait disabled:opacity-60 sm:w-14 ${
                  isWishlisted
                    ? "border-neutral-950 bg-neutral-950 text-white"
                    : "border-neutral-300 bg-white text-neutral-950 hover:border-neutral-950"
                }`}
                aria-label={
                  isWishlisted
                    ? "Remove from wishlist"
                    : "Add to wishlist"
                }
                aria-pressed={
                  isWishlisted
                }
                aria-busy={
                  isWishlistUpdating
                }
              >
                {isWishlistUpdating ? (
                  <LoaderCircle
                    size={20}
                    className="animate-spin"
                  />
                ) : (
                  <Heart
                    size={20}
                    fill={
                      isWishlisted
                        ? "currentColor"
                        : "none"
                    }
                  />
                )}
              </button>
            </div>

            {/* NOTICE */}

            {notice && (
              <div
                className={`mt-5 border px-4 py-3 text-sm ${
                  notice.includes(
                    "added"
                  )
                    ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                    : "border-red-200 bg-red-50 text-red-800"
                }`}
              >
                {notice}

                {notice.includes(
                  "added"
                ) && (
                  <Link
                    to="/cart"
                    className="ml-2 font-semibold underline underline-offset-4"
                  >
                    View bag
                  </Link>
                )}
              </div>
            )}

            {/* BENEFITS */}

            <div className="mt-9 grid gap-4 border-t border-neutral-200 pt-8 sm:grid-cols-3">
              <div className="flex items-start gap-3">
                <Truck
                  size={20}
                  className="mt-0.5 text-amber-700"
                />

                <div>
                  <p className="text-sm font-semibold">
                    Free shipping
                  </p>

                  <p className="mt-1 text-xs leading-5 text-neutral-500">
                    Above ₹4,999
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <RotateCcw
                  size={20}
                  className="mt-0.5 text-amber-700"
                />

                <div>
                  <p className="text-sm font-semibold">
                    Easy exchange
                  </p>

                  <p className="mt-1 text-xs leading-5 text-neutral-500">
                    Within 7 days
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <ShieldCheck
                  size={20}
                  className="mt-0.5 text-amber-700"
                />

                <div>
                  <p className="text-sm font-semibold">
                    Secure checkout
                  </p>

                  <p className="mt-1 text-xs leading-5 text-neutral-500">
                    Protected payment
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* PRODUCT STORY */}

      <section className="border-t border-neutral-200 bg-white px-6 py-16 lg:px-8">
        <div className="mx-auto grid max-w-7xl gap-12 lg:grid-cols-3">
          <div className="lg:col-span-2">
            <p className="text-xs tracking-[0.25em] text-amber-700">
              PRODUCT STORY
            </p>

            <h2 className="mt-4 font-serif text-3xl text-neutral-950">
              Details and craftsmanship
            </h2>

            <p className="mt-6 leading-8 text-neutral-600">
              {
                product.description
              }
            </p>

            <div className="mt-10 grid gap-6 sm:grid-cols-2">
              {product.fit && (
                <div>
                  <p className="text-xs uppercase tracking-wider text-neutral-400">
                    Fit
                  </p>

                  <p className="mt-2 font-medium">
                    {
                      product.fit
                    }
                  </p>
                </div>
              )}

              {product.pattern && (
                <div>
                  <p className="text-xs uppercase tracking-wider text-neutral-400">
                    Pattern
                  </p>

                  <p className="mt-2 font-medium">
                    {
                      product.pattern
                    }
                  </p>
                </div>
              )}

              {product.details
                ?.neckline && (
                <div>
                  <p className="text-xs uppercase tracking-wider text-neutral-400">
                    Neckline
                  </p>

                  <p className="mt-2 font-medium">
                    {
                      product
                        .details
                        .neckline
                    }
                  </p>
                </div>
              )}

              {product.details
                ?.sleeveLength && (
                <div>
                  <p className="text-xs uppercase tracking-wider text-neutral-400">
                    Sleeve
                  </p>

                  <p className="mt-2 font-medium">
                    {
                      product
                        .details
                        .sleeveLength
                    }
                  </p>
                </div>
              )}

              {product.details
                ?.closure && (
                <div>
                  <p className="text-xs uppercase tracking-wider text-neutral-400">
                    Closure
                  </p>

                  <p className="mt-2 font-medium">
                    {
                      product
                        .details
                        .closure
                    }
                  </p>
                </div>
              )}

              {product.details
                ?.countryOfOrigin && (
                <div>
                  <p className="text-xs uppercase tracking-wider text-neutral-400">
                    Country of origin
                  </p>

                  <p className="mt-2 font-medium">
                    {
                      product
                        .details
                        .countryOfOrigin
                    }
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* MATERIALS & CARE */}

          <div className="border border-neutral-200 bg-stone-50 p-7">
            <h3 className="font-serif text-2xl">
              Materials and care
            </h3>

            {product.fabrics
              ?.length >
              0 && (
              <div className="mt-6">
                <p className="text-xs uppercase tracking-wider text-neutral-400">
                  Fabrics
                </p>

                <p className="mt-2 capitalize leading-7 text-neutral-700">
                  {product.fabrics.join(
                    ", "
                  )}
                </p>
              </div>
            )}

            {product.occasions
              ?.length >
              0 && (
              <div className="mt-6">
                <p className="text-xs uppercase tracking-wider text-neutral-400">
                  Perfect for
                </p>

                <p className="mt-2 capitalize leading-7 text-neutral-700">
                  {product.occasions.join(
                    ", "
                  )}
                </p>
              </div>
            )}

            {product
              .careInstructions
              ?.length >
              0 && (
              <div className="mt-6">
                <p className="text-xs uppercase tracking-wider text-neutral-400">
                  Care instructions
                </p>

                <ul className="mt-3 space-y-3">
                  {product.careInstructions.map(
                    (
                      instruction,
                      index
                    ) => (
                      <li
                        key={`${instruction}-${index}`}
                        className="flex gap-3 text-sm leading-6 text-neutral-700"
                      >
                        <Check
                          size={16}
                          className="mt-1 shrink-0 text-amber-700"
                        />

                        {
                          instruction
                        }
                      </li>
                    )
                  )}
                </ul>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* REVIEWS */}

      <ReviewsSection
        key={productId}
        productId={
          productId
        }
        isAuthenticated={
          isAuthenticated
        }
        onRatingChange={
          handleRatingChange
        }
      />
    </main>
  );
}

export default ProductDetails;
