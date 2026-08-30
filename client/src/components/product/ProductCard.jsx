import {
  ArrowUpRight,
  Heart,
  LoaderCircle,
  Star,
} from "lucide-react";

import {
  Link,
  useLocation,
  useNavigate,
} from "react-router-dom";

import useAuthStore from "../../store/authStore";
import useWishlistStore from "../../store/wishlistStore";

import {
  formatCurrency,
} from "../../utils/currency";

const fallbackImage =
  "https://placehold.co/900x1200/171717/d4af37?text=ELEGANCE";

/*
 * =====================================================
 * HELPERS
 * =====================================================
 */

function calculateDiscount(
  sellingPrice,
  compareAtPrice
) {
  const currentPrice =
    Number(sellingPrice);

  const originalPrice =
    Number(compareAtPrice);

  if (
    !Number.isFinite(
      currentPrice
    ) ||
    !Number.isFinite(
      originalPrice
    ) ||
    originalPrice <=
      currentPrice ||
    originalPrice <= 0
  ) {
    return 0;
  }

  return Math.round(
    ((originalPrice -
      currentPrice) /
      originalPrice) *
      100
  );
}

function getProductId(
  product
) {
  return String(
    product?._id ||
      product?.id ||
      ""
  ).trim();
}

function getProductImageData(
  product
) {
  /*
   * ---------------------------------------------------
   * 1. API catalogue primary image
   * ---------------------------------------------------
   */

  if (
    product?.primaryImage
      ?.url
  ) {
    return {
      url:
        product
          .primaryImage.url,

      alt:
        product
          .primaryImage.alt ||
        product?.name ||
        "ÉLÉGANCE product",
    };
  }

  /*
   * ---------------------------------------------------
   * 2. Raw Product.media fallback
   * ---------------------------------------------------
   *
   * Wishlist and other API responses may contain
   * complete Product.media instead of primaryImage.
   */

  const media =
    Array.isArray(
      product?.media
    )
      ? product.media
      : [];

  const imageMedia =
    media
      .filter(
        (mediaItem) =>
          mediaItem?.type ===
            "image" &&
          mediaItem?.url
      )
      .sort(
        (
          first,
          second
        ) => {
          /*
           * Primary image first.
           */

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

          /*
           * Then respect catalogue order.
           */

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

  const selectedImage =
    imageMedia[0];

  if (
    selectedImage?.url
  ) {
    return {
      url:
        selectedImage.url,

      alt:
        selectedImage.alt ||
        product?.name ||
        "ÉLÉGANCE product",
    };
  }

  /*
   * ---------------------------------------------------
   * 3. Final visual fallback
   * ---------------------------------------------------
   */

  return {
    url:
      fallbackImage,

    alt:
      product?.name ||
      "ÉLÉGANCE product",
  };
}

function getBrandName(
  product
) {
  const brand =
    product?.brand;

  if (
    typeof brand ===
    "string"
  ) {
    return (
      brand.trim() ||
      "ÉLÉGANCE"
    );
  }

  return (
    brand?.name ||
    "ÉLÉGANCE"
  );
}

function getPricingSummary(
  product
) {
  const rawMinimumPrice =
    Number(
      product?.pricing
        ?.minPrice
    );

  const rawMaximumPrice =
    Number(
      product?.pricing
        ?.maxPrice
    );

  const rawCompareAtPrice =
    Number(
      product?.pricing
        ?.compareAtPrice
    );

  /*
   * Protect the UI from missing / invalid
   * catalogue summary values.
   */

  const minimumPrice =
    Number.isFinite(
      rawMinimumPrice
    ) &&
    rawMinimumPrice >= 0
      ? rawMinimumPrice
      : 0;

  const maximumPrice =
    Number.isFinite(
      rawMaximumPrice
    ) &&
    rawMaximumPrice >=
      minimumPrice
      ? rawMaximumPrice
      : minimumPrice;

  const compareAtPrice =
    Number.isFinite(
      rawCompareAtPrice
    ) &&
    rawCompareAtPrice > 0
      ? rawCompareAtPrice
      : 0;

  const hasPriceRange =
    maximumPrice >
    minimumPrice;

  /*
   * Product.pricing.compareAtPrice is a catalogue
   * summary across variants.
   *
   * When variants have different prices, comparing
   * that summary directly against minPrice can create
   * a misleading "% OFF".
   *
   * Therefore:
   *
   * fixed price  -> exact percentage is safe
   * price range  -> show SALE, not fake percentage
   */

  const hasSale =
    Boolean(
      product?.pricing
        ?.hasSale
    ) ||
    compareAtPrice >
      minimumPrice;

  const discountPercentage =
    !hasPriceRange
      ? calculateDiscount(
          minimumPrice,
          compareAtPrice
        )
      : 0;

  return {
    minimumPrice,
    maximumPrice,
    compareAtPrice,
    hasPriceRange,
    hasSale,
    discountPercentage,
  };
}

function getInventorySummary(
  product
) {
  const rawAvailableStock =
    product?.inventory
      ?.availableStock;

  const hasInventorySummary =
    rawAvailableStock !==
      undefined &&
    rawAvailableStock !==
      null &&
    Number.isFinite(
      Number(
        rawAvailableStock
      )
    );

  const availableStock =
    hasInventorySummary
      ? Math.max(
          Number(
            rawAvailableStock
          ),
          0
        )
      : null;

  return {
    hasInventorySummary,

    availableStock,

    isSoldOut:
      hasInventorySummary &&
      availableStock <= 0,
  };
}

/*
 * =====================================================
 * PRODUCT CARD
 * =====================================================
 */

function ProductCard({
  product,
}) {
  const navigate =
    useNavigate();

  const location =
    useLocation();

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
      storedAuthentication ||
        token
    );

  /*
   * ===================================================
   * WISHLIST STORE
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
   * SAFE PRODUCT ID
   * ===================================================
   */

  const productId =
    getProductId(
      product
    );

  /*
   * ===================================================
   * SAFE STORE ARRAYS
   * ===================================================
   */

  const safeWishlistItems =
    Array.isArray(
      wishlistItems
    )
      ? wishlistItems
      : [];

  const safePendingProductIds =
    Array.isArray(
      pendingProductIds
    )
      ? pendingProductIds
      : [];

  /*
   * ===================================================
   * WISHLIST STATUS
   * ===================================================
   */

  const isWishlisted =
    Boolean(
      productId
    ) &&
    safeWishlistItems.some(
      (item) =>
        getProductId(
          item
        ) ===
        productId
    );

  const isWishlistUpdating =
    Boolean(
      productId
    ) &&
    safePendingProductIds.includes(
      productId
    );

  /*
   * ===================================================
   * PRODUCT PRICING
   * ===================================================
   */

  const {
    minimumPrice,
    maximumPrice,
    compareAtPrice,
    hasPriceRange,
    hasSale,
    discountPercentage,
  } =
    getPricingSummary(
      product
    );

  /*
   * ===================================================
   * PRODUCT INVENTORY
   * ===================================================
   */

  const {
    isSoldOut,
  } =
    getInventorySummary(
      product
    );

  /*
   * ===================================================
   * PRODUCT IMAGE
   * ===================================================
   */

  const imageData =
    getProductImageData(
      product
    );

  const imageUrl =
    imageData.url;

  const imageAlt =
    imageData.alt;

  /*
   * ===================================================
   * COLOURS
   * ===================================================
   */

  const availableColors =
    Array.isArray(
      product?.availableColors
    )
      ? product
          .availableColors
          .filter(
            (color) =>
              color?.slug ||
              color?.name
          )
      : [];

  /*
   * ===================================================
   * SIZES
   * ===================================================
   */

  const availableSizes =
    Array.isArray(
      product?.availableSizes
    )
      ? [
          ...new Set(
            product
              .availableSizes
              .map(
                (size) =>
                  String(
                    size || ""
                  )
                    .trim()
                    .toUpperCase()
              )
              .filter(
                Boolean
              )
          ),
        ]
      : [];

  /*
   * ===================================================
   * RATINGS
   * ===================================================
   */

  const rating =
    Number(
      product?.ratings
        ?.average ||
        0
    );

  const ratingCount =
    Number(
      product?.ratings
        ?.count ||
        0
    );

  /*
   * ===================================================
   * PRODUCT ROUTING
   * ===================================================
   */

  const productSlug =
    String(
      product?.slug ||
        ""
    ).trim();

  const productName =
    product?.name ||
    "Product";

  const productPath =
    productSlug
      ? `/products/${encodeURIComponent(
          productSlug
        )}`
      : "/products";

  /*
   * ===================================================
   * WISHLIST CLICK
   * ===================================================
   */

  async function handleWishlist(
    event
  ) {
    event.preventDefault();

    event.stopPropagation();

    /*
     * Invalid product should never
     * make a wishlist API request.
     */

    if (!productId) {
      console.error(
        "Wishlist update failed: product ID is missing."
      );

      return;
    }

    /*
     * Prevent duplicate requests while
     * POST / DELETE is still running.
     */

    if (
      isWishlistUpdating
    ) {
      return;
    }

    /*
     * Wishlist backend is authenticated.
     *
     * Guest
     *   ↓
     * Login
     *   ↓
     * preserve current route
     */

    if (
      !isAuthenticated
    ) {
      navigate(
        "/login",
        {
          state: {
            from:
              location.pathname +
              location.search,

            message:
              "Please sign in to save products to your wishlist.",
          },
        }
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
    }
  }

  /*
   * ===================================================
   * UI
   * ===================================================
   */

  return (
    <article className="group relative">
      {/*
       * =================================================
       * PRODUCT IMAGE
       * =================================================
       */}

      <div className="relative overflow-hidden bg-stone-200">
        <Link
          to={
            productPath
          }
          aria-label={`View ${productName}`}
          className="block aspect-[3/4] overflow-hidden"
        >
          <img
            src={
              imageUrl
            }
            alt={
              imageAlt
            }
            loading="lazy"
            decoding="async"
            className={`h-full w-full object-cover transition duration-700 group-hover:scale-105 ${
              isSoldOut
                ? "opacity-75"
                : ""
            }`}
            onError={(
              event
            ) => {
              event.currentTarget.onerror =
                null;

              event.currentTarget.src =
                fallbackImage;
            }}
          />
        </Link>

        {/*
         * =================================================
         * WISHLIST
         * =================================================
         */}

        <button
          type="button"
          onClick={
            handleWishlist
          }
          disabled={
            isWishlistUpdating ||
            !productId
          }
          aria-label={
            isWishlistUpdating
              ? `Updating ${productName} wishlist status`
              : isWishlisted
                ? `Remove ${productName} from wishlist`
                : `Add ${productName} to wishlist`
          }
          aria-pressed={
            isWishlisted
          }
          aria-busy={
            isWishlistUpdating
          }
          className={`absolute right-4 top-4 z-20 flex h-10 w-10 items-center justify-center rounded-full border shadow-sm backdrop-blur-md transition ${
            isWishlisted
              ? "border-neutral-950 bg-neutral-950 text-white"
              : "border-white/60 bg-white/85 text-neutral-800 hover:bg-neutral-950 hover:text-white"
          } ${
            isWishlistUpdating
              ? "cursor-wait opacity-70"
              : ""
          } disabled:cursor-not-allowed`}
        >
          {isWishlistUpdating ? (
            <LoaderCircle
              size={18}
              className="animate-spin"
            />
          ) : (
            <Heart
              size={18}
              fill={
                isWishlisted
                  ? "currentColor"
                  : "none"
              }
            />
          )}
        </button>

        {/*
         * =================================================
         * PRODUCT FLAGS
         * =================================================
         */}

        <div className="absolute left-4 top-4 z-10 flex flex-col items-start gap-2">
          {product
            ?.isNewArrival &&
            !isSoldOut && (
              <span className="bg-white px-3 py-1.5 text-[10px] font-semibold tracking-[0.16em] text-neutral-900">
                NEW
              </span>
            )}

          {product
            ?.isBestSeller &&
            !isSoldOut && (
              <span className="bg-amber-700 px-3 py-1.5 text-[10px] font-semibold tracking-[0.16em] text-white">
                BEST SELLER
              </span>
            )}

          {product
            ?.isLimitedEdition &&
            !isSoldOut && (
              <span className="bg-neutral-950 px-3 py-1.5 text-[10px] font-semibold tracking-[0.16em] text-white">
                LIMITED
              </span>
            )}
        </div>

        {/*
         * =================================================
         * STOCK / SALE BADGE
         * =================================================
         */}

        {isSoldOut ? (
          <span className="absolute bottom-4 left-4 z-10 bg-neutral-950 px-3 py-1.5 text-xs font-semibold tracking-[0.12em] text-white">
            SOLD OUT
          </span>
        ) : hasPriceRange &&
          hasSale ? (
          <span className="absolute bottom-4 left-4 z-10 bg-red-700 px-3 py-1.5 text-xs font-semibold text-white">
            SALE
          </span>
        ) : discountPercentage >
          0 ? (
          <span className="absolute bottom-4 left-4 z-10 bg-red-700 px-3 py-1.5 text-xs font-semibold text-white">
            {
              discountPercentage
            }
            % OFF
          </span>
        ) : null}

        {/*
         * =================================================
         * OPEN PRODUCT
         * =================================================
         */}

        <Link
          to={
            productPath
          }
          className="absolute bottom-4 right-4 z-10 flex h-11 w-11 translate-y-4 items-center justify-center rounded-full bg-white text-neutral-950 opacity-0 shadow-lg transition duration-300 group-hover:translate-y-0 group-hover:opacity-100"
          aria-label={`Open ${productName}`}
        >
          <ArrowUpRight
            size={19}
          />
        </Link>
      </div>

      {/*
       * ===================================================
       * PRODUCT INFORMATION
       * ===================================================
       */}

      <div className="pt-5">
        {/*
         * =================================================
         * BRAND + NAME + RATING
         * =================================================
         */}

        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-amber-700">
              {getBrandName(
                product
              )}
            </p>

            <Link
              to={
                productPath
              }
              className="mt-2 block font-serif text-xl leading-7 text-neutral-950 transition hover:text-amber-800"
            >
              {
                productName
              }
            </Link>
          </div>

          {rating > 0 && (
            <div className="flex shrink-0 items-center gap-1 text-xs text-neutral-600">
              <Star
                size={14}
                className="text-amber-600"
                fill="currentColor"
              />

              <span>
                {rating.toFixed(
                  1
                )}
              </span>

              {ratingCount >
                0 && (
                <span className="text-neutral-400">
                  (
                  {
                    ratingCount
                  }
                  )
                </span>
              )}
            </div>
          )}
        </div>

        {/*
         * =================================================
         * DESCRIPTION
         * =================================================
         */}

        <p className="mt-2 min-h-12 text-sm leading-6 text-neutral-500">
          {product
            ?.shortDescription ||
            "Discover this piece from the ÉLÉGANCE collection."}
        </p>

        {/*
         * =================================================
         * PRICE
         * =================================================
         */}

        <div className="mt-4">
          {hasPriceRange ? (
            /*
             * Multiple variants have different prices.
             *
             * Example:
             *
             * M  = ₹8,999
             * L  = ₹9,199
             * XL = ₹9,499
             *
             * Catalogue:
             *
             * From ₹8,999
             */

            <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
              <span className="text-xs font-medium uppercase tracking-[0.12em] text-neutral-500">
                From
              </span>

              <span className="font-semibold text-neutral-950">
                {formatCurrency(
                  minimumPrice
                )}
              </span>

              <span className="text-xs text-neutral-400">
                up to{" "}
                {formatCurrency(
                  maximumPrice
                )}
              </span>
            </div>
          ) : (
            /*
             * All variants share the same price.
             */

            <div className="flex flex-wrap items-center gap-2">
              <span className="font-semibold text-neutral-950">
                {formatCurrency(
                  minimumPrice
                )}
              </span>

              {compareAtPrice >
                minimumPrice && (
                <span className="text-sm text-neutral-400 line-through">
                  {formatCurrency(
                    compareAtPrice
                  )}
                </span>
              )}

              {discountPercentage >
                0 && (
                <span className="text-xs font-semibold text-emerald-700">
                  Save{" "}
                  {
                    discountPercentage
                  }
                  %
                </span>
              )}
            </div>
          )}

          {isSoldOut && (
            <p className="mt-2 text-xs font-semibold uppercase tracking-[0.12em] text-red-700">
              Currently unavailable
            </p>
          )}
        </div>

        {/*
         * =================================================
         * COLOURS + SIZES
         * =================================================
         */}

        <div className="mt-5 flex min-h-10 items-center justify-between gap-4 border-t border-neutral-200 pt-4">
          {/*
           * -----------------------------------------------
           * COLOUR SWATCHES
           * -----------------------------------------------
           */}

          <div className="flex min-w-0 items-center">
            {availableColors.length >
            0 ? (
              <>
                {availableColors
                  .slice(
                    0,
                    4
                  )
                  .map(
                    (
                      color,
                      index
                    ) => (
                      <span
                        key={
                          color?.slug ||
                          color?.name ||
                          index
                        }
                        title={
                          color?.name ||
                          "Colour"
                        }
                        aria-label={
                          color?.name ||
                          "Product colour"
                        }
                        className="-ml-1 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-white bg-white shadow-sm first:ml-0"
                      >
                        <span
                          className="h-5 w-5 rounded-full border border-black/10"
                          style={{
                            backgroundColor:
                              color?.hex ||
                              "#d6d3d1",
                          }}
                        />
                      </span>
                    )
                  )}

                {availableColors.length >
                  4 && (
                  <span className="ml-2 whitespace-nowrap text-xs text-neutral-500">
                    +
                    {availableColors.length -
                      4}{" "}
                    more
                  </span>
                )}
              </>
            ) : (
              <span className="text-xs text-neutral-400">
                —
              </span>
            )}
          </div>

          {/*
           * -----------------------------------------------
           * AVAILABLE SIZES
           * -----------------------------------------------
           */}

          {availableSizes.length >
            0 && (
            <p className="max-w-[55%] truncate text-right text-xs text-neutral-500">
              {availableSizes
                .slice(
                  0,
                  4
                )
                .join(
                  " · "
                )}

              {availableSizes.length >
                4 &&
                ` · +${
                  availableSizes.length -
                  4
                }`}
            </p>
          )}
        </div>
      </div>
    </article>
  );
}

export default ProductCard;