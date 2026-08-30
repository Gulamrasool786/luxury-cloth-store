import {
  AlertCircle,
  Archive,
  ArrowLeft,
  ArrowRight,
  Boxes,
  CheckCircle2,
  Edit3,
  ExternalLink,
  LoaderCircle,
  Package,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
} from "lucide-react";

import {
  useEffect,
  useRef,
  useState,
} from "react";

import {
  Link,
  useSearchParams,
} from "react-router-dom";

import {
  getAdminProducts,
  updateAdminProduct,
} from "../../services/adminProductService.js";

import {
  getCategories,
} from "../../services/categoryService.js";

const LIMIT = 12;

const STATUS_OPTIONS = [
  ["all", "All statuses"],
  ["draft", "Draft"],
  ["published", "Published"],
  ["archived", "Archived"],
];

const STOCK_OPTIONS = [
  ["all", "All inventory"],
  ["in-stock", "In stock"],
  ["low-stock", "Low stock"],
  ["out-of-stock", "Out of stock"],
];

const SORT_OPTIONS = [
  ["newest", "Newest first"],
  ["oldest", "Oldest first"],
  ["name", "Product name"],
  ["price-low", "Price: low to high"],
  ["price-high", "Price: high to low"],
  ["stock-low", "Lowest stock first"],
];

function validOption(value, options, fallback) {
  return options.some(([key]) => key === value)
    ? value
    : fallback;
}

function formatMoney(value, currency = "INR") {
  const amount = Number(value);

  try {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency,
      maximumFractionDigits: 2,
    }).format(Number.isFinite(amount) ? amount : 0);
  } catch {
    return `₹${Number.isFinite(amount) ? amount.toFixed(2) : "0.00"}`;
  }
}

function statusClasses(status) {
  const styles = {
    published:
      "border-emerald-200 bg-emerald-50 text-emerald-800",
    draft:
      "border-amber-200 bg-amber-50 text-amber-800",
    archived:
      "border-neutral-300 bg-neutral-100 text-neutral-600",
  };

  return styles[status] || styles.draft;
}

function getPrimaryImage(product) {
  const media = Array.isArray(product.media)
    ? product.media.filter(
        (item) => item.type === "image" && item.url
      )
    : [];

  return (
    media.find((item) => item.isPrimary) ||
    [...media].sort(
      (first, second) =>
        Number(first.displayOrder || 0) -
        Number(second.displayOrder || 0)
    )[0] ||
    null
  );
}

function ProductThumbnail({ product }) {
  const image = getPrimaryImage(product);
  const [failedUrl, setFailedUrl] = useState("");

  return (
    <div className="flex h-24 w-20 shrink-0 items-center justify-center overflow-hidden border border-neutral-200 bg-stone-100">
      {image && failedUrl !== image.url ? (
        <img
          src={image.url}
          alt={image.alt || product.name}
          loading="lazy"
          onError={() => setFailedUrl(image.url)}
          className="h-full w-full object-cover"
        />
      ) : (
        <Package
          size={28}
          className="text-neutral-400"
          aria-label="No product image available"
        />
      )}
    </div>
  );
}

function FilterSelect({
  label,
  value,
  onChange,
  options,
  disabled = false,
}) {
  return (
    <label className="block">
      <span className="mb-2 block text-xs font-semibold text-neutral-600">
        {label}
      </span>

      <select
        value={value}
        onChange={(event) => onChange(event.target.value)}
        disabled={disabled}
        className="h-12 w-full border border-neutral-300 bg-white px-3 text-sm outline-none focus:border-neutral-950 disabled:opacity-50"
      >
        {options.map(([key, text]) => (
          <option key={key} value={key}>
            {text}
          </option>
        ))}
      </select>
    </label>
  );
}

function AdminProducts() {
  const [searchParams, setSearchParams] = useSearchParams();

  const requestedPage = Number.parseInt(
    searchParams.get("page") || "1",
    10
  );

  const page =
    Number.isSafeInteger(requestedPage) && requestedPage > 0
      ? requestedPage
      : 1;

  const status = validOption(
    searchParams.get("status"),
    STATUS_OPTIONS,
    "all"
  );

  const stock = validOption(
    searchParams.get("stock"),
    STOCK_OPTIONS,
    "all"
  );

  const sort = validOption(
    searchParams.get("sort"),
    SORT_OPTIONS,
    "newest"
  );

  const category = searchParams.get("category") || "all";
  const search = searchParams.get("search") || "";

  const [reload, setReload] = useState(0);

  const [catalogue, setCatalogue] = useState({
    key: "",
    products: [],
    summary: null,
    pagination: null,
    error: "",
    errorStatus: null,
  });

  const [categoryState, setCategoryState] = useState({
    items: [],
    error: "",
  });

  const [pendingId, setPendingId] = useState("");
  const [notice, setNotice] = useState(null);

  const mutationLock = useRef(false);

  const requestKey = JSON.stringify({
    page,
    status,
    stock,
    sort,
    category,
    search,
    reload,
  });

  const loading = catalogue.key !== requestKey;

  /*
   * Load category choices.
   * The existing backend treats active=all as no active filter.
   */
  useEffect(() => {
    let active = true;

    async function loadCategories() {
      try {
        const categories = await getCategories({
          active: "all",
        });

        if (!active) return;

        setCategoryState({
          items: Array.isArray(categories) ? categories : [],
          error: "",
        });
      } catch (error) {
        if (!active) return;

        setCategoryState({
          items: [],
          error:
            error.response?.data?.message ||
            error.message ||
            "Category filters could not be loaded.",
        });
      }
    }

    loadCategories();

    return () => {
      active = false;
    };
  }, [reload]);

  /*
   * Cancel obsolete requests when filters or page change.
   * Old results are hidden while a new request is loading.
   */
  useEffect(() => {
    const controller = new AbortController();

    async function loadProducts() {
      try {
        const result = await getAdminProducts(
          {
            page,
            limit: LIMIT,
            status,
            stock,
            category,
            search,
            sort,
          },
          {
            signal: controller.signal,
          }
        );

        if (controller.signal.aborted) return;

        const totalPages = Math.max(
          Number(result.pagination?.totalPages) || 1,
          1
        );

        // Archiving the last item on a filtered page can remove that page.
        if (page > totalPages) {
          setSearchParams(
            (current) => {
              const next = new URLSearchParams(current);
              next.set("page", String(totalPages));
              return next;
            },
            { replace: true }
          );
          return;
        }

        setCatalogue({
          key: requestKey,
          products: Array.isArray(result.products)
            ? result.products
            : [],
          summary: result.summary || null,
          pagination: result.pagination || null,
          error: "",
          errorStatus: null,
        });
      } catch (error) {
        if (
          controller.signal.aborted ||
          error.code === "ERR_CANCELED"
        ) {
          return;
        }

        setCatalogue({
          key: requestKey,
          products: [],
          summary: null,
          pagination: null,
          error: error.message || "Products could not be loaded.",
          errorStatus: error.status || null,
        });
      }
    }

    loadProducts();

    return () => {
      controller.abort();
    };
  }, [
    page,
    status,
    stock,
    category,
    search,
    sort,
    requestKey,
    setSearchParams,
  ]);

  function changeFilters(changes, resetPage = true) {
    if (mutationLock.current) return;

    setNotice(null);

    setSearchParams((current) => {
      const next = new URLSearchParams(current);

      if (resetPage) {
        next.delete("page");
      }

      for (const [key, value] of Object.entries(changes)) {
        if (
          value === "" ||
          value === "all" ||
          (key === "page" && Number(value) === 1) ||
          (key === "sort" && value === "newest")
        ) {
          next.delete(key);
        } else {
          next.set(key, String(value));
        }
      }

      return next;
    });
  }

  function handleSearch(event) {
    event.preventDefault();

    const formData = new FormData(event.currentTarget);

    changeFilters({
      search: String(formData.get("search") || "").trim(),
    });
  }

  function resetFilters() {
    if (mutationLock.current) return;

    setNotice(null);
    setSearchParams({});
  }

  function refreshProducts() {
    if (mutationLock.current) return;

    setNotice(null);
    setReload((current) => current + 1);
  }

  async function changeProductStatus(product) {
    if (mutationLock.current || loading) return;

    const restoring = product.status === "archived";
    const nextStatus = restoring ? "draft" : "archived";

    const confirmed = window.confirm(
      restoring
        ? `Restore "${product.name}" as a draft?\n\nIt will remain hidden from customers until published.`
        : `Archive "${product.name}"?\n\nIt will be hidden from the storefront. Its records and images will be retained.`
    );

    if (!confirmed) return;

    mutationLock.current = true;
    setPendingId(product._id);
    setNotice(null);

    try {
      await updateAdminProduct(product._id, {
        expectedUpdatedAt: product.updatedAt,
        product: {
          status: nextStatus,
        },
      });

      setNotice({
        type: "success",
        message: restoring
          ? `"${product.name}" was restored as a draft.`
          : `"${product.name}" was archived.`,
      });

      setReload((current) => current + 1);
    } catch (error) {
      setNotice({
        type: "error",
        message:
          error.status === 409
            ? `${error.message} Refresh the list before trying again.`
            : error.message || "The product status could not be updated.",
      });
    } finally {
      mutationLock.current = false;
      setPendingId("");
    }
  }

  const categoryOptions = [
    ["all", "All categories"],
    ...categoryState.items.map((item) => [
      String(item._id),
      `${item.path || item.name}${item.isActive === false ? " (inactive)" : ""}`,
    ]),
  ];

  // Keep an existing URL filter visible even if category loading fails.
  if (
    category !== "all" &&
    !categoryOptions.some(([id]) => id === category)
  ) {
    categoryOptions.push([category, "Selected category"]);
  }

  const summaryCards = [
    ["Matching products", "totalProducts"],
    ["Published", "published"],
    ["Drafts", "draft"],
    ["Low-stock products", "lowStock"],
    ["Available units", "availableUnits"],
  ];

  const pagination = catalogue.pagination;
  const busy = Boolean(pendingId);

  const buttonClass =
    "inline-flex items-center justify-center gap-2 border border-neutral-300 bg-white px-4 py-3 text-sm font-semibold transition hover:border-amber-700 hover:text-amber-700 disabled:cursor-not-allowed disabled:opacity-40";

  return (
    <main className="min-h-screen bg-neutral-100 px-4 py-10 sm:px-7 lg:px-10">
      <div className="mx-auto max-w-7xl">
        <header className="flex flex-col justify-between gap-5 border-b border-neutral-300 pb-8 lg:flex-row lg:items-end">
          <div>
            <p className="text-xs font-semibold tracking-[0.3em] text-amber-700">
              ÉLÉGANCE ADMIN
            </p>

            <h1 className="mt-3 font-serif text-4xl text-neutral-950 sm:text-5xl">
              Product Management
            </h1>

            <p className="mt-4 text-neutral-600">
              Manage your catalogue, publishing status and inventory.
            </p>
          </div>

          <div className="flex flex-wrap gap-3">
            <Link to="/admin/orders" className={buttonClass}>
              Orders
            </Link>

            <Link to="/" className={buttonClass}>
              View storefront
            </Link>

            <Link
              to="/admin/products/new"
              className="inline-flex items-center justify-center gap-2 bg-neutral-950 px-5 py-3 text-sm font-semibold text-white transition hover:bg-amber-800"
            >
              <Plus size={18} />
              Add Product
            </Link>
          </div>
        </header>

        <section
          aria-label="Filtered product summary"
          className="mt-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-5"
        >
          {summaryCards.map(([label, key]) => (
            <article
              key={key}
              className="border border-neutral-200 bg-white p-5"
            >
              <Boxes size={22} className="text-amber-700" />

              <p className="mt-5 text-xs font-semibold uppercase tracking-wider text-neutral-500">
                {label}
              </p>

              <p className="mt-2 text-2xl font-bold text-neutral-950">
                {loading || catalogue.error
                  ? "—"
                  : Number(catalogue.summary?.[key] || 0).toLocaleString(
                      "en-IN"
                    )}
              </p>
            </article>
          ))}
        </section>

        <p className="mt-3 text-xs text-neutral-500">
          Counts reflect the current filters. Inventory totals include
          active variants only.
        </p>

        <section
          aria-label="Product filters"
          className="mt-7 border border-neutral-200 bg-white p-5"
        >
          <form
            key={search}
            onSubmit={handleSearch}
            className="flex flex-col gap-3 sm:flex-row"
          >
            <label className="relative flex-1">
              <span className="sr-only">Search products</span>

              <Search
                size={18}
                className="absolute left-4 top-1/2 -translate-y-1/2 text-neutral-400"
              />

              <input
                type="search"
                name="search"
                defaultValue={search}
                maxLength={100}
                disabled={busy}
                placeholder="Search product name, slug, brand or SKU"
                className="h-12 w-full border border-neutral-300 pl-11 pr-4 text-sm outline-none focus:border-neutral-950 disabled:opacity-50"
              />
            </label>

            <button
              type="submit"
              disabled={busy}
              className="h-12 bg-neutral-950 px-6 text-sm font-semibold text-white disabled:opacity-40"
            >
              Search
            </button>
          </form>

          <div className="mt-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <FilterSelect
              label="Publishing status"
              value={status}
              options={STATUS_OPTIONS}
              disabled={busy}
              onChange={(value) => changeFilters({ status: value })}
            />

            <FilterSelect
              label="Inventory"
              value={stock}
              options={STOCK_OPTIONS}
              disabled={busy}
              onChange={(value) => changeFilters({ stock: value })}
            />

            <FilterSelect
              label="Category"
              value={category}
              options={categoryOptions}
              disabled={busy}
              onChange={(value) => changeFilters({ category: value })}
            />

            <FilterSelect
              label="Sort products"
              value={sort}
              options={SORT_OPTIONS}
              disabled={busy}
              onChange={(value) => changeFilters({ sort: value })}
            />
          </div>

          <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={resetFilters}
              disabled={busy}
              className="text-sm font-semibold text-neutral-600 underline underline-offset-4 disabled:opacity-40"
            >
              Clear filters
            </button>

            <button
              type="button"
              onClick={refreshProducts}
              disabled={busy || loading}
              className={buttonClass}
            >
              <RefreshCw size={16} />
              Refresh
            </button>
          </div>

          {categoryState.error && (
            <p role="alert" className="mt-4 text-sm text-amber-800">
              {categoryState.error} You can still use the other filters.
            </p>
          )}
        </section>

        {notice && (
          <div
            role={notice.type === "error" ? "alert" : "status"}
            className={`mt-6 flex items-start gap-3 border p-5 ${
              notice.type === "error"
                ? "border-red-200 bg-red-50 text-red-800"
                : "border-emerald-200 bg-emerald-50 text-emerald-800"
            }`}
          >
            {notice.type === "error" ? (
              <AlertCircle size={21} className="shrink-0" />
            ) : (
              <CheckCircle2 size={21} className="shrink-0" />
            )}

            <p className="text-sm">{notice.message}</p>
          </div>
        )}

        {loading ? (
          <div
            role="status"
            className="mt-8 flex min-h-72 items-center justify-center border border-neutral-200 bg-white"
          >
            <LoaderCircle className="animate-spin" />
            <span className="ml-3">Loading products...</span>
          </div>
        ) : catalogue.error ? (
          <section
            role="alert"
            className="mt-8 border border-red-200 bg-red-50 p-6 text-red-800"
          >
            <div className="flex items-start gap-3">
              <AlertCircle className="shrink-0" />

              <div>
                <h2 className="font-semibold">
                  Products could not be loaded
                </h2>

                <p className="mt-2 text-sm">{catalogue.error}</p>
              </div>
            </div>

            <div className="mt-5 flex gap-3">
              <button
                type="button"
                onClick={refreshProducts}
                className={buttonClass}
              >
                Try again
              </button>

              {catalogue.errorStatus === 401 && (
                <Link to="/login" className={buttonClass}>
                  Sign in
                </Link>
              )}
            </div>
          </section>
        ) : catalogue.products.length === 0 ? (
          <section className="mt-8 border border-neutral-200 bg-white px-6 py-16 text-center">
            <Package
              size={45}
              className="mx-auto text-neutral-300"
            />

            <h2 className="mt-5 font-serif text-2xl">
              No matching products
            </h2>

            <p className="mt-3 text-neutral-500">
              Adjust your filters or add a product.
            </p>

            <button
              type="button"
              onClick={resetFilters}
              className={`${buttonClass} mt-6`}
            >
              Clear filters
            </button>
          </section>
        ) : (
          <section
            aria-label="Product list"
            className="mt-8 overflow-hidden border border-neutral-200 bg-white"
          >
            <div className="hidden grid-cols-[minmax(0,2fr)_1fr_1fr_0.8fr_1.2fr] gap-5 border-b border-neutral-200 bg-neutral-50 px-5 py-4 text-xs font-bold uppercase tracking-wider text-neutral-500 xl:grid">
              <span>Product</span>
              <span>Price</span>
              <span>Inventory</span>
              <span>Status</span>
              <span>Actions</span>
            </div>

            <div className="divide-y divide-neutral-200">
              {catalogue.products.map((product) => {
                const available = Number(
                  product.inventory?.availableStock || 0
                );

                const activeVariants = Number(
                  product.inventory?.variantCount || 0
                );

                const totalVariants = Number(
                  product.totalVariantCount || 0
                );

                const lowStockCount = Number(
                  product.lowStockCount || 0
                );

                const minimum = Number(
                  product.pricing?.minPrice || 0
                );

                const maximum = Number(
                  product.pricing?.maxPrice || 0
                );

                const currency = product.pricing?.currency || "INR";

                const archived = product.status === "archived";
                const saving = pendingId === product._id;

                return (
                  <article
                    key={product._id}
                    className="grid gap-5 px-5 py-6 xl:grid-cols-[minmax(0,2fr)_1fr_1fr_0.8fr_1.2fr] xl:items-center"
                  >
                    <div className="flex min-w-0 gap-4">
                      <ProductThumbnail product={product} />

                      <div className="min-w-0">
                        <h2 className="break-words font-semibold text-neutral-950">
                          {product.name}
                        </h2>

                        <p className="mt-1 text-xs text-neutral-500">
                          {product.brand?.name || "ÉLÉGANCE"}
                        </p>

                        <p className="mt-2 break-words text-xs text-neutral-500">
                          {product.primaryCategory?.path ||
                            product.primaryCategory?.name ||
                            "No primary category"}
                        </p>

                        {product.isFeatured && (
                          <span className="mt-2 inline-block text-[10px] font-bold uppercase tracking-wider text-amber-700">
                            Featured
                          </span>
                        )}
                      </div>
                    </div>

                    <div>
                      <p className="mb-1 text-xs text-neutral-500 xl:hidden">
                        Price
                      </p>

                      <p className="text-sm font-bold">
                        {formatMoney(minimum, currency)}

                        {maximum > minimum && (
                          <>
                            {" – "}
                            {formatMoney(maximum, currency)}
                          </>
                        )}
                      </p>
                    </div>

                    <div>
                      <p className="text-sm font-semibold">
                        {available.toLocaleString("en-IN")} available
                      </p>

                      <p className="mt-1 text-xs text-neutral-500">
                        {activeVariants} active / {totalVariants} variants
                      </p>

                      {available === 0 ? (
                        <p className="mt-2 text-xs font-semibold text-red-700">
                          Out of stock
                        </p>
                      ) : lowStockCount > 0 ? (
                        <p className="mt-2 text-xs font-semibold text-amber-700">
                          {lowStockCount} low-stock variant
                          {lowStockCount === 1 ? "" : "s"}
                        </p>
                      ) : (
                        <p className="mt-2 text-xs font-semibold text-emerald-700">
                          In stock
                        </p>
                      )}
                    </div>

                    <div>
                      <span
                        className={`inline-flex border px-3 py-2 text-xs font-bold uppercase ${statusClasses(
                          product.status
                        )}`}
                      >
                        {product.status}
                      </span>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      {busy ? (
                        <span className="inline-flex cursor-not-allowed items-center gap-2 border border-neutral-200 px-3 py-2 text-xs text-neutral-400">
                          <Edit3 size={15} />
                          Edit
                        </span>
                      ) : (
                        <Link
                          to={`/admin/products/${product._id}/edit`}
                          className="inline-flex items-center gap-2 bg-neutral-950 px-3 py-2 text-xs font-semibold text-white hover:bg-amber-800"
                        >
                          <Edit3 size={15} />
                          Edit
                        </Link>
                      )}

                      {product.status === "published" && (
                        <Link
                          to={`/products/${encodeURIComponent(product.slug)}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-2 border border-neutral-300 px-3 py-2 text-xs font-semibold hover:border-amber-700"
                          aria-label={`View ${product.name} in a new tab`}
                        >
                          <ExternalLink size={15} />
                          View
                        </Link>
                      )}

                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => changeProductStatus(product)}
                        className="inline-flex items-center gap-2 border border-neutral-300 px-3 py-2 text-xs font-semibold hover:border-amber-700 disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        {saving ? (
                          <LoaderCircle
                            size={15}
                            className="animate-spin"
                          />
                        ) : archived ? (
                          <RotateCcw size={15} />
                        ) : (
                          <Archive size={15} />
                        )}

                        {saving
                          ? "Saving..."
                          : archived
                            ? "Restore draft"
                            : "Archive"}
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        )}

        {!loading &&
          !catalogue.error &&
          pagination &&
          pagination.totalPages > 1 && (
            <nav
              aria-label="Product pagination"
              className="mt-8 flex flex-wrap items-center justify-between gap-4"
            >
              <button
                type="button"
                disabled={busy || !pagination.hasPreviousPage}
                onClick={() =>
                  changeFilters({ page: page - 1 }, false)
                }
                className={buttonClass}
              >
                <ArrowLeft size={17} />
                Previous
              </button>

              <p className="text-sm text-neutral-600">
                Page {pagination.page} of {pagination.totalPages}
              </p>

              <button
                type="button"
                disabled={busy || !pagination.hasNextPage}
                onClick={() =>
                  changeFilters({ page: page + 1 }, false)
                }
                className={buttonClass}
              >
                Next
                <ArrowRight size={17} />
              </button>
            </nav>
          )}
      </div>
    </main>
  );
}

export default AdminProducts;