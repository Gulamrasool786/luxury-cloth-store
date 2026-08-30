import {
  AlertCircle,
  ArrowRight,
  Heart,
  LoaderCircle,
  ShoppingBag,
  Sparkles,
  Trash2,
} from "lucide-react";

import {
  useEffect,
  useState,
} from "react";

import {
  Link,
} from "react-router-dom";

import useWishlistStore from "../store/wishlistStore";

import {
  formatCurrency,
} from "../utils/currency";

const fallbackImage =
  "https://placehold.co/900x1200/171717/d4af37?text=ELEGANCE";

/*
 * =====================================================
 * HELPERS
 * =====================================================
 */

function getProductId(product) {
  return String(
    product?._id ||
      product?.id ||
      ""
  ).trim();
}

function getBrandName(product) {
  if (
    typeof product?.brand ===
    "string"
  ) {
    return (
      product.brand.trim() ||
      "ÉLÉGANCE"
    );
  }

  return (
    product?.brand?.name ||
    "ÉLÉGANCE"
  );
}

function getProductImage(product) {
  if (
    product?.primaryImage?.url
  ) {
    return product.primaryImage.url;
  }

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

  if (primary?.url) {
    return primary.url;
  }

  return (
    media.find(
      (item) =>
        item?.type ===
          "image" &&
        item?.url
    )?.url ||
    fallbackImage
  );
}

function getProductImageAlt(product) {
  const media =
    Array.isArray(
      product?.media
    )
      ? product.media
      : [];

  return (
    product?.primaryImage?.alt ||
    media.find(
      (item) =>
        item?.isPrimary
    )?.alt ||
    product?.name ||
    "ÉLÉGANCE product"
  );
}

function getMinimumPrice(product) {
  const value =
    Number(
      product?.pricing?.minPrice ??
        product?.pricing?.price ??
        0
    );

  return Number.isFinite(value)
    ? value
    : 0;
}

function getMaximumPrice(product) {
  const value =
    Number(
      product?.pricing?.maxPrice ??
        product?.pricing?.minPrice ??
        0
    );

  return Number.isFinite(value)
    ? value
    : 0;
}

function Wishlist() {
  /*
   * ===================================================
   * STORE
   * ===================================================
   */

  const items =
    useWishlistStore(
      (state) =>
        state.items
    );

  const loading =
    useWishlistStore(
      (state) =>
        state.loading
    );

  const initialized =
    useWishlistStore(
      (state) =>
        state.initialized
    );

  const storeError =
    useWishlistStore(
      (state) =>
        state.error
    );

  const pendingProductIds =
    useWishlistStore(
      (state) =>
        state.pendingProductIds
    );

  const loadWishlist =
    useWishlistStore(
      (state) =>
        state.loadWishlist
    );

  const removeItem =
    useWishlistStore(
      (state) =>
        state.removeItem
    );

  const clearWishlist =
    useWishlistStore(
      (state) =>
        state.clearWishlist
    );

  const clearError =
    useWishlistStore(
      (state) =>
        state.clearError
    );

  /*
   * ===================================================
   * LOCAL UI STATE
   * ===================================================
   */

  const [
    actionStatus,
    setActionStatus,
  ] = useState({
    clearing: false,
    error: "",
    success: "",
  });

  /*
   * ===================================================
   * SAFE VALUES
   * ===================================================
   */

  const wishlistItems =
    Array.isArray(items)
      ? items
      : [];

  const pendingIds =
    Array.isArray(
      pendingProductIds
    )
      ? pendingProductIds
      : [];

  /*
   * ===================================================
   * LOAD
   * ===================================================
   */

  useEffect(() => {
    if (initialized) {
      return;
    }

    loadWishlist().catch(
      (error) => {
        console.error(
          "Wishlist loading failed:",
          error
        );
      }
    );
  }, [
    initialized,
    loadWishlist,
  ]);

  /*
   * ===================================================
   * REMOVE
   * ===================================================
   */

  async function handleRemove(
    product
  ) {
    const productId =
      getProductId(
        product
      );

    if (
      !productId ||
      pendingIds.includes(
        productId
      )
    ) {
      return;
    }

    setActionStatus({
      clearing: false,
      error: "",
      success: "",
    });

    clearError?.();

    try {
      await removeItem(
        productId
      );

      setActionStatus({
        clearing: false,
        error: "",
        success:
          `${product?.name || "Product"} removed from your wishlist.`,
      });
    } catch (error) {
      setActionStatus({
        clearing: false,

        error:
          error?.message ||
          "Product could not be removed.",

        success: "",
      });
    }
  }

  /*
   * ===================================================
   * CLEAR ALL
   * ===================================================
   */

  async function handleClearWishlist() {
    if (
      wishlistItems.length === 0 ||
      actionStatus.clearing
    ) {
      return;
    }

    const confirmed =
      window.confirm(
        "Remove every product from your wishlist?"
      );

    if (!confirmed) {
      return;
    }

    setActionStatus({
      clearing: true,
      error: "",
      success: "",
    });

    clearError?.();

    try {
      await clearWishlist();

      setActionStatus({
        clearing: false,
        error: "",
        success:
          "Your wishlist has been cleared.",
      });
    } catch (error) {
      setActionStatus({
        clearing: false,

        error:
          error?.message ||
          "Wishlist could not be cleared.",

        success: "",
      });
    }
  }

  /*
   * ===================================================
   * INITIAL LOADING
   * ===================================================
   */

  if (
    loading &&
    !initialized
  ) {
    return (
      <main className="min-h-[70vh] bg-stone-50">
        <div className="mx-auto flex max-w-7xl items-center justify-center px-6 py-24">
          <div className="text-center">
            <LoaderCircle
              size={34}
              className="mx-auto animate-spin text-amber-700"
            />

            <p className="mt-5 text-sm font-medium text-neutral-600">
              Loading your saved pieces...
            </p>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-stone-50">
      {/* HERO */}
      <section className="border-b border-neutral-800 bg-neutral-950 px-6 py-14 text-white lg:px-8 lg:py-16">
        <div className="mx-auto max-w-7xl">
          <div className="flex flex-col justify-between gap-8 lg:flex-row lg:items-end">
            <div>
              <div className="flex items-center gap-2 text-amber-400">
                <Sparkles
                  size={16}
                />

                <p className="text-xs font-semibold tracking-[0.28em]">
                  YOUR CURATION
                </p>
              </div>

              <h1 className="mt-4 font-serif text-4xl sm:text-5xl lg:text-6xl">
                Wishlist
              </h1>

              <p className="mt-5 max-w-2xl leading-7 text-neutral-300">
                Keep your favourite ÉLÉGANCE pieces together and return whenever you are ready to choose your perfect size and colour.
              </p>
            </div>

            <div className="flex items-center gap-3 text-sm text-neutral-300">
              <Heart
                size={18}
              />

              <span>
                {
                  wishlistItems.length
                }{" "}
                {wishlistItems.length ===
                1
                  ? "saved piece"
                  : "saved pieces"}
              </span>
            </div>
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 lg:py-14">
        {/* FEEDBACK */}
        {(actionStatus.error ||
          storeError) && (
          <div className="mb-8 flex items-start gap-3 border border-red-200 bg-red-50 p-5 text-red-800">
            <AlertCircle
              size={20}
              className="mt-0.5 shrink-0"
            />

            <div>
              <p className="font-semibold">
                Wishlist action failed
              </p>

              <p className="mt-1 text-sm">
                {actionStatus.error ||
                  storeError}
              </p>
            </div>
          </div>
        )}

        {actionStatus.success && (
          <div className="mb-8 border border-emerald-200 bg-emerald-50 p-4 text-sm font-medium text-emerald-800">
            {
              actionStatus.success
            }
          </div>
        )}

        {/* EMPTY */}
        {!loading &&
          wishlistItems.length ===
            0 && (
            <section className="border border-neutral-200 bg-white px-6 py-20 text-center">
              <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-stone-100">
                <Heart
                  size={26}
                  className="text-neutral-500"
                />
              </div>

              <p className="mt-6 text-xs font-semibold tracking-[0.25em] text-amber-700">
                NOTHING SAVED YET
              </p>

              <h2 className="mt-3 font-serif text-3xl text-neutral-950">
                Build your collection
              </h2>

              <p className="mx-auto mt-4 max-w-xl leading-7 text-neutral-600">
                Tap the heart on any piece you love and it will appear here.
              </p>

              <Link
                to="/products"
                className="mt-8 inline-flex items-center gap-2 bg-neutral-950 px-7 py-4 text-sm font-semibold text-white transition hover:bg-amber-800"
              >
                Explore products

                <ArrowRight
                  size={17}
                />
              </Link>
            </section>
          )}

        {/* TOOLBAR */}
        {wishlistItems.length >
          0 && (
          <>
            <div className="mb-7 flex flex-col justify-between gap-4 border-b border-neutral-200 pb-6 sm:flex-row sm:items-center">
              <div>
                <h2 className="font-serif text-2xl text-neutral-950">
                  Saved pieces
                </h2>

                <p className="mt-1 text-sm text-neutral-500">
                  Your wishlist is stored securely with your account.
                </p>
              </div>

              <button
                type="button"
                onClick={
                  handleClearWishlist
                }
                disabled={
                  actionStatus.clearing ||
                  pendingIds.length >
                    0
                }
                className="inline-flex items-center justify-center gap-2 border border-neutral-300 bg-white px-5 py-3 text-sm font-semibold text-neutral-700 transition hover:border-red-700 hover:text-red-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {actionStatus.clearing ? (
                  <>
                    <LoaderCircle
                      size={16}
                      className="animate-spin"
                    />

                    Clearing...
                  </>
                ) : (
                  <>
                    <Trash2
                      size={16}
                    />

                    Clear wishlist
                  </>
                )}
              </button>
            </div>

            {/* GRID */}
            <section className="grid gap-8 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {wishlistItems.map(
                (product) => {
                  const productId =
                    getProductId(
                      product
                    );

                  const productName =
                    product?.name ||
                    "Product";

                  const productSlug =
                    String(
                      product?.slug ||
                        ""
                    ).trim();

                  const productPath =
                    productSlug
                      ? `/products/${encodeURIComponent(
                          productSlug
                        )}`
                      : "/products";

                  const minimumPrice =
                    getMinimumPrice(
                      product
                    );

                  const maximumPrice =
                    getMaximumPrice(
                      product
                    );

                  const hasRange =
                    maximumPrice >
                    minimumPrice;

                  const removing =
                    pendingIds.includes(
                      productId
                    );

                  return (
                    <article
                      key={
                        productId ||
                        productSlug
                      }
                      className="group flex h-full flex-col border border-neutral-200 bg-white"
                    >
                      {/* IMAGE */}
                      <div className="relative overflow-hidden bg-stone-200">
                        <Link
                          to={
                            productPath
                          }
                          className="block aspect-[3/4] overflow-hidden"
                          aria-label={`View ${productName}`}
                        >
                          <img
                            src={getProductImage(
                              product
                            )}
                            alt={getProductImageAlt(
                              product
                            )}
                            loading="lazy"
                            className="h-full w-full object-cover transition duration-700 group-hover:scale-105"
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

                        {product?.isNewArrival && (
                          <span className="absolute left-3 top-3 bg-white px-3 py-1.5 text-[10px] font-semibold tracking-[0.16em] text-neutral-900">
                            NEW
                          </span>
                        )}

                        <button
                          type="button"
                          onClick={() =>
                            handleRemove(
                              product
                            )
                          }
                          disabled={
                            removing
                          }
                          className="absolute right-3 top-3 flex h-10 w-10 items-center justify-center rounded-full border border-white/70 bg-white/90 text-neutral-900 shadow-sm backdrop-blur transition hover:bg-red-700 hover:text-white disabled:cursor-wait disabled:opacity-70"
                          aria-label={`Remove ${productName} from wishlist`}
                        >
                          {removing ? (
                            <LoaderCircle
                              size={17}
                              className="animate-spin"
                            />
                          ) : (
                            <Heart
                              size={18}
                              fill="currentColor"
                            />
                          )}
                        </button>
                      </div>

                      {/* DETAILS */}
                      <div className="flex flex-1 flex-col p-5">
                        <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-amber-700">
                          {getBrandName(
                            product
                          )}
                        </p>

                        <Link
                          to={
                            productPath
                          }
                          className="mt-2 font-serif text-xl leading-7 text-neutral-950 transition hover:text-amber-800"
                        >
                          {
                            productName
                          }
                        </Link>

                        <p className="mt-3 line-clamp-2 text-sm leading-6 text-neutral-500">
                          {product?.shortDescription ||
                            "A distinguished piece from the ÉLÉGANCE collection."}
                        </p>

                        <div className="mt-4 flex flex-wrap items-center gap-2">
                          <span className="font-semibold text-neutral-950">
                            {formatCurrency(
                              minimumPrice
                            )}
                          </span>

                          {hasRange && (
                            <>
                              <span className="text-neutral-400">
                                –
                              </span>

                              <span className="font-semibold text-neutral-950">
                                {formatCurrency(
                                  maximumPrice
                                )}
                              </span>
                            </>
                          )}
                        </div>

                        {/* ACTIONS */}
                        <div className="mt-auto grid gap-2 pt-6">
                          <Link
                            to={
                              productPath
                            }
                            state={{
                              fromWishlist:
                                true,

                              wishlistProductId:
                                productId,
                            }}
                            className="flex items-center justify-center gap-2 bg-neutral-950 px-4 py-3 text-sm font-semibold text-white transition hover:bg-amber-800"
                          >
                            <ShoppingBag
                              size={17}
                            />

                            Choose options
                          </Link>

                          <button
                            type="button"
                            onClick={() =>
                              handleRemove(
                                product
                              )
                            }
                            disabled={
                              removing
                            }
                            className="flex items-center justify-center gap-2 border border-neutral-300 px-4 py-3 text-sm font-semibold text-neutral-600 transition hover:border-red-700 hover:text-red-700 disabled:cursor-wait disabled:opacity-50"
                          >
                            {removing ? (
                              <LoaderCircle
                                size={16}
                                className="animate-spin"
                              />
                            ) : (
                              <Trash2
                                size={16}
                              />
                            )}

                            {removing
                              ? "Removing..."
                              : "Remove"}
                          </button>
                        </div>
                      </div>
                    </article>
                  );
                }
              )}
            </section>
          </>
        )}
      </div>
    </main>
  );
}

export default Wishlist;