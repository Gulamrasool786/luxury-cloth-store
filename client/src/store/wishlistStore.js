import { create } from "zustand";

import {
  addProductToWishlist,
  clearWishlist as clearWishlistRequest,
  getMyWishlist,
  removeProductFromWishlist,
} from "../services/wishlistService.js";

/*
 * =====================================================
 * HELPERS
 * =====================================================
 */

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

function safeArray(value) {
  return Array.isArray(value)
    ? value
    : [];
}

/*
 * Backend response:
 *
 * {
 *   _id: wishlistItemId,
 *   product: {...},
 *   createdAt: ...
 * }
 *
 * Frontend store keeps the product
 * directly inside state.items.
 */
function normalizeWishlistItems(
  wishlistItems
) {
  return safeArray(
    wishlistItems
  )
    .map(
      (wishlistItem) => {
        const product =
          wishlistItem?.product;

        if (
          !product?._id
        ) {
          return null;
        }

        return {
          ...product,

          wishlistItemId:
            wishlistItem?._id ||
            "",

          wishlistSavedAt:
            wishlistItem
              ?.createdAt ||
            null,
        };
      }
    )
    .filter(Boolean);
}

/*
 * =====================================================
 * STORE
 * =====================================================
 */

const useWishlistStore =
  create((set, get) => ({
    /*
     * =================================================
     * STATE
     * =================================================
     */

    items: [],

    loading: false,

    initialized: false,

    error: "",

    /*
     * Contains product IDs currently
     * performing POST/DELETE requests.
     */
    pendingProductIds: [],

    /*
     * =================================================
     * LOAD WISHLIST
     * =================================================
     */

    loadWishlist: async ({
      force = false,
    } = {}) => {
      const state =
        get();

      /*
       * Prevent duplicate load
       * requests.
       */
      if (state.loading) {
        return;
      }

      /*
       * Already loaded.
       */
      if (
        state.initialized &&
        !force
      ) {
        return;
      }

      set({
        loading: true,
        error: "",
      });

      try {
        const result =
          await getMyWishlist({
            page: 1,
            limit: 50,
          });

        const normalizedItems =
          normalizeWishlistItems(
            result?.items
          );

        set({
          items:
            normalizedItems,

          loading: false,

          initialized: true,

          error: "",
        });

        return normalizedItems;
      } catch (error) {
        const message =
          error?.message ||
          "Wishlist could not be loaded.";

        set({
          loading: false,

          /*
           * Mark request as attempted.
           * A manual retry can use:
           *
           * loadWishlist({
           *   force: true
           * })
           */
          initialized: true,

          error:
            message,
        });

        throw error;
      }
    },

    /*
     * =================================================
     * CHECK MEMBERSHIP
     * =================================================
     */

    isInWishlist:
      (productOrId) => {
        const productId =
          normalizeProductId(
            productOrId
          );

        if (!productId) {
          return false;
        }

        return safeArray(
          get().items
        ).some(
          (item) =>
            normalizeProductId(
              item
            ) ===
            productId
        );
      },

    /*
     * =================================================
     * CHECK REQUEST STATUS
     * =================================================
     */

    isWishlistPending:
      (productOrId) => {
        const productId =
          normalizeProductId(
            productOrId
          );

        if (!productId) {
          return false;
        }

        return safeArray(
          get()
            .pendingProductIds
        ).includes(
          productId
        );
      },

    /*
     * =================================================
     * ADD ITEM
     * =================================================
     */

    addItem:
      async (product) => {
        const productId =
          normalizeProductId(
            product
          );

        if (!productId) {
          throw new Error(
            "Product ID is required."
          );
        }

        /*
         * Product already exists.
         * Treat as successful/idempotent.
         */
        if (
          get().isInWishlist(
            productId
          )
        ) {
          return true;
        }

        /*
         * Prevent duplicate request.
         */
        if (
          get().isWishlistPending(
            productId
          )
        ) {
          return false;
        }

        set(
          (state) => ({
            pendingProductIds: [
              ...safeArray(
                state
                  .pendingProductIds
              ),

              productId,
            ],

            error: "",
          })
        );

        try {
          /*
           * MongoDB/API is the
           * source of truth.
           */
          await addProductToWishlist(
            productId
          );

          set(
            (state) => {
              const currentItems =
                safeArray(
                  state.items
                );

              const alreadyExists =
                currentItems.some(
                  (item) =>
                    normalizeProductId(
                      item
                    ) ===
                    productId
                );

              /*
               * ProductCard and
               * ProductDetails send
               * the complete product
               * object.
               */
              const nextItems =
                alreadyExists
                  ? currentItems
                  : product &&
                      typeof product ===
                        "object"
                    ? [
                        product,
                        ...currentItems,
                      ]
                    : currentItems;

              return {
                items:
                  nextItems,

                pendingProductIds:
                  safeArray(
                    state
                      .pendingProductIds
                  ).filter(
                    (id) =>
                      id !==
                      productId
                  ),

                error: "",
              };
            }
          );

          /*
           * If only an ID was passed
           * instead of a full product
           * object, synchronize with
           * the backend again.
           */
          if (
            !product ||
            typeof product !==
              "object"
          ) {
            await get().loadWishlist({
              force: true,
            });
          }

          return true;
        } catch (error) {
          const message =
            error?.message ||
            "Product could not be saved.";

          set(
            (state) => ({
              pendingProductIds:
                safeArray(
                  state
                    .pendingProductIds
                ).filter(
                  (id) =>
                    id !==
                    productId
                ),

              error:
                message,
            })
          );

          throw error;
        }
      },

    /*
     * =================================================
     * REMOVE ITEM
     * =================================================
     */

    removeItem:
      async (
        productOrId
      ) => {
        const productId =
          normalizeProductId(
            productOrId
          );

        if (!productId) {
          throw new Error(
            "Product ID is required."
          );
        }

        /*
         * Prevent duplicate DELETE.
         */
        if (
          get().isWishlistPending(
            productId
          )
        ) {
          return false;
        }

        set(
          (state) => ({
            pendingProductIds: [
              ...safeArray(
                state
                  .pendingProductIds
              ),

              productId,
            ],

            error: "",
          })
        );

        try {
          await removeProductFromWishlist(
            productId
          );

          set(
            (state) => ({
              items:
                safeArray(
                  state.items
                ).filter(
                  (item) =>
                    normalizeProductId(
                      item
                    ) !==
                    productId
                ),

              pendingProductIds:
                safeArray(
                  state
                    .pendingProductIds
                ).filter(
                  (id) =>
                    id !==
                    productId
                ),

              error: "",
            })
          );

          return true;
        } catch (error) {
          const message =
            error?.message ||
            "Product could not be removed.";

          set(
            (state) => ({
              pendingProductIds:
                safeArray(
                  state
                    .pendingProductIds
                ).filter(
                  (id) =>
                    id !==
                    productId
                ),

              error:
                message,
            })
          );

          throw error;
        }
      },

    /*
     * =================================================
     * TOGGLE ITEM
     * =================================================
     *
     * IMPORTANT:
     *
     * This is the ONLY toggleItem
     * definition in the entire store.
     *
     * It must never call:
     *
     * get().toggleItem(...)
     *
     * because that would recursively
     * call itself forever.
     * =================================================
     */

    toggleItem:
      async (product) => {
        const productId =
          normalizeProductId(
            product
          );

        if (!productId) {
          throw new Error(
            "Product ID is required."
          );
        }

        /*
         * Ignore repeated clicks
         * while API request is active.
         */
        if (
          get().isWishlistPending(
            productId
          )
        ) {
          return get().isInWishlist(
            productId
          );
        }

        /*
         * Existing product:
         * REMOVE.
         */
        if (
          get().isInWishlist(
            productId
          )
        ) {
          await get().removeItem(
            productId
          );

          return false;
        }

        /*
         * Missing product:
         * ADD.
         */
        await get().addItem(
          product
        );

        return true;
      },

    /*
     * =================================================
     * CLEAR ENTIRE WISHLIST
     * =================================================
     */

    clearWishlist:
      async () => {
        /*
         * Do not clear while
         * individual wishlist
         * mutations are running.
         */
        if (
          safeArray(
            get()
              .pendingProductIds
          ).length > 0
        ) {
          throw new Error(
            "Please wait for the current wishlist update to finish."
          );
        }

        set({
          error: "",
        });

        try {
          await clearWishlistRequest();

          set({
            items: [],

            pendingProductIds:
              [],

            error: "",
          });

          return true;
        } catch (error) {
          const message =
            error?.message ||
            "Wishlist could not be cleared.";

          set({
            error:
              message,
          });

          throw error;
        }
      },

    /*
     * =================================================
     * RESET LOCAL WISHLIST
     * =================================================
     *
     * Used after logout.
     *
     * Does NOT call the backend.
     * =================================================
     */

    resetWishlist:
      () => {
        set({
          items: [],

          loading: false,

          initialized: false,

          error: "",

          pendingProductIds:
            [],
        });
      },

    /*
     * =================================================
     * CLEAR ERROR
     * =================================================
     */

    clearError:
      () => {
        set({
          error: "",
        });
      },
  }));

export default useWishlistStore;