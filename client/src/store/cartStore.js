import { create } from "zustand";
import { persist } from "zustand/middleware";

function getAvailableStock(variant) {
  const providedAvailableStock = Number(
    variant?.availableStock
  );

  if (Number.isFinite(providedAvailableStock)) {
    return Math.max(providedAvailableStock, 0);
  }

  const stock = Number(variant?.stock || 0);
  const reservedStock = Number(
    variant?.reservedStock || 0
  );

  return Math.max(stock - reservedStock, 0);
}

const useCartStore = create(
  persist(
    (set, get) => ({
      items: [],

      addItem: (product, variant, quantity = 1) => {
        if (!product?._id || !variant?._id) {
          return;
        }

        const availableStock =
          getAvailableStock(variant);

        if (availableStock <= 0) {
          return;
        }

        const requestedQuantity = Math.max(
          Number.parseInt(quantity, 10) || 1,
          1
        );

        const cartKey = `${product._id}:${variant._id}`;

        const existingItem = get().items.find(
          (item) => item.cartKey === cartKey
        );

        if (existingItem) {
          set((state) => ({
            items: state.items.map((item) =>
              item.cartKey === cartKey
                ? {
                    ...item,

                    quantity: Math.min(
                      item.quantity +
                        requestedQuantity,
                      availableStock
                    ),

                    availableStock,
                  }
                : item
            ),
          }));

          return;
        }

        const primaryMediaImage =
          product.media?.find(
            (item) =>
              item.type === "image" &&
              item.isPrimary
          ) ||
          product.media?.find(
            (item) => item.type === "image"
          );

        const image =
          variant.images?.[0]?.url ||
          product.primaryImage?.url ||
          primaryMediaImage?.url ||
          "";

        set((state) => ({
          items: [
            ...state.items,
            {
              cartKey,

              productId: product._id,
              variantId: variant._id,

              slug: product.slug,
              name: product.name,

              brand:
                product.brand?.name ||
                "ÉLÉGANCE",

              image,

              sku: variant.sku,

              color: {
                name: variant.color?.name || "",
                slug: variant.color?.slug || "",
                hex: variant.color?.hex || "",
              },

              size: variant.size,

              price: Number(variant.price || 0),

              compareAtPrice: Number(
                variant.compareAtPrice || 0
              ),

              quantity: Math.min(
                requestedQuantity,
                availableStock
              ),

              availableStock,
            },
          ],
        }));
      },

      increaseQuantity: (cartKey) => {
        set((state) => ({
          items: state.items.map((item) =>
            item.cartKey === cartKey
              ? {
                  ...item,

                  quantity: Math.min(
                    item.quantity + 1,
                    item.availableStock
                  ),
                }
              : item
          ),
        }));
      },

      decreaseQuantity: (cartKey) => {
        const currentItem = get().items.find(
          (item) => item.cartKey === cartKey
        );

        if (!currentItem) {
          return;
        }

        if (currentItem.quantity <= 1) {
          get().removeItem(cartKey);
          return;
        }

        set((state) => ({
          items: state.items.map((item) =>
            item.cartKey === cartKey
              ? {
                  ...item,
                  quantity: item.quantity - 1,
                }
              : item
          ),
        }));
      },

      setQuantity: (cartKey, quantity) => {
        const requestedQuantity = Math.max(
          Number.parseInt(quantity, 10) || 1,
          1
        );

        set((state) => ({
          items: state.items.map((item) =>
            item.cartKey === cartKey
              ? {
                  ...item,

                  quantity: Math.min(
                    requestedQuantity,
                    item.availableStock
                  ),
                }
              : item
          ),
        }));
      },

      removeItem: (cartKey) => {
        set((state) => ({
          items: state.items.filter(
            (item) => item.cartKey !== cartKey
          ),
        }));
      },

      clearCart: () => {
        set({
          items: [],
        });
      },
    }),
    {
      name: "elegance-cart",
    }
  )
);

export default useCartStore;