import {
  ArrowLeft,
  Minus,
  Plus,
  ShoppingBag,
  Trash2,
} from "lucide-react";
import { Link } from "react-router-dom";

import useCartStore from "../store/cartStore";
import { formatCurrency } from "../utils/currency";


const fallbackImage =
  "https://placehold.co/600x800/171717/d4af37?text=ELEGANCE";

function Cart() {
  const items = useCartStore(
    (state) => state.items
  );

  const increaseQuantity = useCartStore(
    (state) => state.increaseQuantity
  );

  const decreaseQuantity = useCartStore(
    (state) => state.decreaseQuantity
  );

  const removeItem = useCartStore(
    (state) => state.removeItem
  );

  const clearCart = useCartStore(
    (state) => state.clearCart
  );

  const subtotal = items.reduce(
    (total, item) =>
      total + item.price * item.quantity,
    0
  );

  const shipping =
    subtotal === 0 || subtotal >= 4999
      ? 0
      : 299;

  const grandTotal = subtotal + shipping;
  const canCheckout = Array.isArray(items) && items.length > 0;

  if (items.length === 0) {
    return (
      <main className="flex min-h-[70vh] items-center justify-center bg-stone-50 px-6 py-20">
        <div className="max-w-lg text-center">
          <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-neutral-100">
            <ShoppingBag
              size={34}
              className="text-neutral-500"
            />
          </div>

          <p className="mt-7 text-xs tracking-[0.3em] text-amber-700">
            YOUR SHOPPING BAG
          </p>

          <h1 className="mt-4 font-serif text-4xl text-neutral-950">
            Your bag is empty
          </h1>

          <p className="mt-5 leading-7 text-neutral-600">
            Discover timeless pieces and add
            your preferred colour and size.
          </p>

          <Link
            to="/"
            className="mt-8 inline-flex items-center gap-2 bg-neutral-950 px-7 py-4 text-sm font-semibold text-white"
          >
            <ArrowLeft size={18} />
            Continue shopping
          </Link>
        </div>
      </main>
    );
  }

  return (
    <main className="bg-stone-50 px-6 py-12 lg:px-8 lg:py-16">
      <div className="mx-auto max-w-7xl">
        <div className="flex flex-col justify-between gap-5 border-b border-neutral-200 pb-8 sm:flex-row sm:items-end">
          <div>
            <p className="text-xs tracking-[0.3em] text-amber-700">
              ÉLÉGANCE
            </p>

            <h1 className="mt-4 font-serif text-4xl text-neutral-950 sm:text-5xl">
              Shopping bag
            </h1>

            <p className="mt-3 text-sm text-neutral-500">
              {items.reduce(
                (total, item) =>
                  total + item.quantity,
                0
              )}{" "}
              items selected
            </p>
          </div>

          <button
            type="button"
            onClick={clearCart}
            className="text-sm font-semibold text-red-700 underline underline-offset-4"
          >
            Clear shopping bag
          </button>
        </div>

        <div className="mt-10 grid gap-10 lg:grid-cols-[1fr_380px]">
          <div className="space-y-5">
            {items.map((item) => (
              <article
                key={item.cartKey}
                className="grid gap-5 border border-neutral-200 bg-white p-4 sm:grid-cols-[150px_1fr] sm:p-5"
              >
                <Link
                  to={`/products/${item.slug}`}
                  className="aspect-[3/4] overflow-hidden bg-neutral-200"
                >
                  <img
                    src={
                      item.image ||
                      fallbackImage
                    }
                    alt={item.name}
                    className="h-full w-full object-cover"
                    onError={(event) => {
                      event.currentTarget.onerror =
                        null;

                      event.currentTarget.src =
                        fallbackImage;
                    }}
                  />
                </Link>

                <div className="flex flex-col">
                  <div className="flex items-start justify-between gap-5">
                    <div>
                      <p className="text-[11px] uppercase tracking-[0.18em] text-amber-700">
                        {item.brand}
                      </p>

                      <Link
                        to={`/products/${item.slug}`}
                        className="mt-2 block font-serif text-2xl text-neutral-950"
                      >
                        {item.name}
                      </Link>

                      <div className="mt-4 space-y-1 text-sm text-neutral-500">
                        <p>
                          Colour:{" "}
                          <span className="font-medium text-neutral-800">
                            {item.color.name}
                          </span>
                        </p>

                        <p>
                          Size:{" "}
                          <span className="font-medium text-neutral-800">
                            {item.size}
                          </span>
                        </p>

                        <p>
                          SKU: {item.sku}
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() =>
                        removeItem(
                          item.cartKey
                        )
                      }
                      className="rounded-full p-2 text-neutral-500 transition hover:bg-red-50 hover:text-red-700"
                      aria-label={`Remove ${item.name}`}
                    >
                      <Trash2 size={19} />
                    </button>
                  </div>

                  <div className="mt-auto flex flex-wrap items-end justify-between gap-5 pt-7">
                    <div className="flex h-11 items-center border border-neutral-300">
                      <button
                        type="button"
                        onClick={() =>
                          decreaseQuantity(
                            item.cartKey
                          )
                        }
                        className="flex h-full w-11 items-center justify-center hover:bg-neutral-100"
                        aria-label="Decrease quantity"
                      >
                        <Minus size={16} />
                      </button>

                      <span className="min-w-10 text-center text-sm font-semibold">
                        {item.quantity}
                      </span>

                      <button
                        type="button"
                        onClick={() =>
                          increaseQuantity(
                            item.cartKey
                          )
                        }
                        disabled={
                          item.quantity >=
                          item.availableStock
                        }
                        className="flex h-full w-11 items-center justify-center hover:bg-neutral-100 disabled:cursor-not-allowed disabled:text-neutral-300"
                        aria-label="Increase quantity"
                      >
                        <Plus size={16} />
                      </button>
                    </div>

                    <div className="text-right">
                      <p className="text-lg font-semibold">
                        {formatCurrency(
                          item.price *
                            item.quantity
                        )}
                      </p>

                      {item.compareAtPrice >
                        item.price && (
                        <p className="mt-1 text-sm text-neutral-400 line-through">
                          {formatCurrency(
                            item.compareAtPrice *
                              item.quantity
                          )}
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              </article>
            ))}
          </div>

          <aside className="h-fit border border-neutral-200 bg-white p-7 lg:sticky lg:top-28">
            <p className="text-xs tracking-[0.25em] text-amber-700">
              ORDER SUMMARY
            </p>

            <h2 className="mt-4 font-serif text-3xl">
              Your total
            </h2>

            <div className="mt-8 space-y-4 text-sm">
              <div className="flex justify-between gap-5">
                <span className="text-neutral-600">
                  Subtotal
                </span>

                <span className="font-semibold">
                  {formatCurrency(subtotal)}
                </span>
              </div>

              <div className="flex justify-between gap-5">
                <span className="text-neutral-600">
                  Shipping
                </span>

                <span className="font-semibold">
                  {shipping === 0
                    ? "Complimentary"
                    : formatCurrency(
                        shipping
                      )}
                </span>
              </div>

              <div className="flex justify-between gap-5">
                <span className="text-neutral-600">
                  Taxes
                </span>

                <span className="text-neutral-500">
                  Included
                </span>
              </div>
            </div>

            <div className="mt-7 flex items-center justify-between border-t border-neutral-200 pt-6">
              <span className="font-semibold">
                Grand total
              </span>

              <span className="text-2xl font-semibold">
                {formatCurrency(grandTotal)}
              </span>
            </div>

            {subtotal < 4999 && (
              <p className="mt-5 bg-amber-50 px-4 py-3 text-xs leading-5 text-amber-900">
                Add{" "}
                {formatCurrency(
                  4999 - subtotal
                )}{" "}
                more for complimentary
                shipping.
              </p>
            )}
            <Link
            to={
              canCheckout
              ? "/checkout"
              : "/cart"
            }
            onClick={(event)=>{
              if(!canCheckout){
                event.preventDefault();
              }
            }}
            aria-disabled={
              !canCheckout
            }
            className={`mt-7 flex min-h-14 w-full items-center justify-center bg-black text-white px-6 py-4 font-semibold transition hover:bg-amber-700 ${!canCheckout
              ? "cursor-not-allowed opacity-50"
              : ""
            }`}
            >
              Proceed to Checkout
            </Link>
            <Link
              to="/"
              className="mt-5 flex w-full items-center justify-center gap-2 py-3 text-sm font-semibold text-neutral-600 transition hover:text-neutral-950"
            >
              <ArrowLeft size={17} />
              Continue shopping
            </Link>
          </aside>
        </div>
      </div>
    </main>
  );
}

export default Cart;