import {
  ArrowRight,
  CircleAlert,
} from "lucide-react";
import {
  useEffect,
  useState,
} from "react";
import { Link } from "react-router-dom";

import ProductCard from "../product/ProductCard";
import ProductCardSkeleton from "../product/ProductCardSkeleton";
import { getFeaturedProducts } from "../../services/productService";

function FeaturedProducts() {
  const [products, setProducts] = useState([]);

  const [status, setStatus] = useState({
    loading: true,
    error: "",
  });

  const [retryCount, setRetryCount] =
    useState(0);

  useEffect(() => {
    let componentActive = true;

    async function loadFeaturedProducts() {
      setStatus({
        loading: true,
        error: "",
      });

      try {
        const featuredProducts =
          await getFeaturedProducts(8);

        if (!componentActive) {
          return;
        }

        setProducts(featuredProducts);

        setStatus({
          loading: false,
          error: "",
        });
      } catch (error) {
        if (!componentActive) {
          return;
        }

        console.error(
          "Featured products failed:",
          error
        );

        setStatus({
          loading: false,

          error:
            error.response?.data?.message ||
            "Featured products could not be loaded.",
        });
      }
    }

    loadFeaturedProducts();

    return () => {
      componentActive = false;
    };
  }, [retryCount]);

  return (
    <section className="bg-white px-6 py-24 lg:px-8">
      <div className="mx-auto max-w-7xl">
        <div className="mb-12 flex flex-col justify-between gap-6 sm:flex-row sm:items-end">
          <div>
            <p className="text-xs tracking-[0.3em] text-amber-700">
              EXCEPTIONAL PIECES
            </p>

            <h2 className="mt-4 font-serif text-4xl text-neutral-950 sm:text-5xl">
              Featured collection
            </h2>

            <p className="mt-5 max-w-xl text-sm leading-7 text-neutral-600">
              Discover selected pieces defined by
              craftsmanship, refined materials and
              timeless design.
            </p>
          </div>

          <Link
            to="/products"
            className="inline-flex items-center gap-2 text-sm font-semibold tracking-wide text-neutral-900 transition hover:text-amber-700"
          >
            View all products
            <ArrowRight size={17} />
          </Link>
        </div>

        {status.error && (
          <div className="mb-10 flex flex-col items-start justify-between gap-5 border border-red-200 bg-red-50 p-6 sm:flex-row sm:items-center">
            <div className="flex items-start gap-3 text-red-800">
              <CircleAlert
                size={21}
                className="mt-0.5 shrink-0"
              />

              <div>
                <p className="font-semibold">
                  Products could not be loaded
                </p>

                <p className="mt-1 text-sm">
                  {status.error}
                </p>

                <p className="mt-2 text-xs">
                  Confirm that the backend is running
                  on port 5000.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() =>
                setRetryCount(
                  (current) => current + 1
                )
              }
              className="bg-red-800 px-5 py-3 text-sm font-semibold text-white transition hover:bg-red-900"
            >
              Try Again
            </button>
          </div>
        )}

        <div className="grid gap-x-6 gap-y-14 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {status.loading &&
            Array.from({
              length: 8,
            }).map((_, index) => (
              <ProductCardSkeleton
                key={index}
              />
            ))}

          {!status.loading &&
            products.map((product) => (
              <ProductCard
                key={product._id}
                product={product}
              />
            ))}
        </div>

        {!status.loading &&
          !status.error &&
          products.length === 0 && (
            <div className="border border-amber-200 bg-amber-50 px-6 py-12 text-center">
              <h3 className="font-serif text-2xl text-neutral-950">
                No featured products found
              </h3>

              <p className="mt-3 text-sm text-neutral-600">
                Make sure products are seeded and have
                isFeatured set to true.
              </p>
            </div>
          )}
      </div>
    </section>
  );
}

export default FeaturedProducts;