import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  LoaderCircle,
  RefreshCw,
  Save,
} from "lucide-react";

import {
  useEffect,
  useRef,
  useState,
} from "react";

import {
  Link,
  useParams,
} from "react-router-dom";

import {
  getAdminProductById,
  updateAdminProduct,
} from "../../services/adminProductService.js";

import {
  getCategories,
} from "../../services/categoryService.js";

const GENDERS = ["women", "men", "kids", "unisex"];

const AGE_GROUPS = [
  "newborn",
  "toddler",
  "child",
  "teen",
  "adult",
];

const PRODUCT_FLAGS = [
  ["isFeatured", "Featured"],
  ["isNewArrival", "New arrival"],
  ["isBestSeller", "Best seller"],
  ["isLimitedEdition", "Limited edition"],
];

const NUMBER_FIELDS = [
  ["price", "Selling price", "0.01"],
  ["compareAtPrice", "Original price", "0.01"],
  ["costPrice", "Cost price", "0.01"],
  ["stock", "Stock", "1"],
  ["lowStockThreshold", "Low-stock threshold", "1"],
  ["weightGrams", "Weight in grams", "any"],
];

const inputClass =
  "mt-2 w-full border border-neutral-300 bg-white px-3 py-3 text-sm outline-none focus:border-neutral-950 disabled:bg-neutral-100";

function getId(value) {
  return String(value?._id || value || "");
}

function commaList(value) {
  return [
    ...new Set(
      String(value || "")
        .split(",")
        .map((item) => item.trim())
        .filter(Boolean)
    ),
  ];
}

function productFormFrom(product) {
  return {
    name: product.name || "",
    slug: product.slug || "",
    brandName: product.brand?.name || "",
    collectionName: product.fashionCollection?.name || "",
    shortDescription: product.shortDescription || "",
    description: product.description || "",

    genders: [...(product.genders || [])],
    ageGroups: [...(product.ageGroups || [])],

    categoryIds: (product.categories || []).map(getId),
    primaryCategoryId: getId(product.primaryCategory),

    occasions: (product.occasions || []).join(", "),
    fabrics: (product.fabrics || []).join(", "),
    tags: (product.tags || []).join(", "),

    fit: product.fit || "",
    pattern: product.pattern || "",

    neckline: product.details?.neckline || "",
    sleeveLength: product.details?.sleeveLength || "",
    closure: product.details?.closure || "",
    countryOfOrigin: product.details?.countryOfOrigin || "",

    careInstructions: (product.careInstructions || []).join("\n"),

    status: product.status || "draft",
    isFeatured: Boolean(product.isFeatured),
    isNewArrival: Boolean(product.isNewArrival),
    isBestSeller: Boolean(product.isBestSeller),
    isLimitedEdition: Boolean(product.isLimitedEdition),

    seoTitle: product.seo?.title || "",
    seoDescription: product.seo?.description || "",
  };
}

function variantFormFrom(variant) {
  return {
    _id: getId(variant),
    sku: variant.sku || "",
    size: variant.size || "",
    colorName: variant.color?.name || "",
    colorSlug: variant.color?.slug || "",
    colorHex: variant.color?.hex || "",

    price: String(variant.price ?? 0),
    compareAtPrice: String(variant.compareAtPrice ?? 0),
    costPrice: String(variant.costPrice ?? 0),
    stock: String(variant.stock ?? 0),
    lowStockThreshold: String(variant.lowStockThreshold ?? 5),
    weightGrams: String(variant.weightGrams ?? 0),

    barcode: variant.barcode || "",
    active: variant.active !== false,
  };
}

function createEditorState(product, key) {
  const form = productFormFrom(product);
  const variants = (product.variants || []).map(variantFormFrom);

  return {
    key,
    product,
    form,
    originalForm: form,
    variants,
    originalVariants: variants,
    error: "",
  };
}

function different(first, second) {
  return JSON.stringify(first) !== JSON.stringify(second);
}

function buildChanges(editor) {
  const product = {};
  const form = editor.form;
  const original = editor.originalForm;

  const directFields = [
    "name",
    "slug",
    "brandName",
    "collectionName",
    "shortDescription",
    "description",
    "genders",
    "ageGroups",
    "categoryIds",
    "primaryCategoryId",
    "fit",
    "pattern",
    "status",
    "isFeatured",
    "isNewArrival",
    "isBestSeller",
    "isLimitedEdition",
  ];

  for (const field of directFields) {
    if (different(form[field], original[field])) {
      product[field] = form[field];
    }
  }

  for (const field of ["occasions", "fabrics", "tags"]) {
    if (form[field] !== original[field]) {
      product[field] = commaList(form[field]);
    }
  }

  if (form.careInstructions !== original.careInstructions) {
    product.careInstructions = form.careInstructions
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean);
  }

  const details = {};

  for (const field of [
    "neckline",
    "sleeveLength",
    "closure",
    "countryOfOrigin",
  ]) {
    if (form[field] !== original[field]) {
      details[field] = form[field];
    }
  }

  if (Object.keys(details).length) {
    product.details = details;
  }

  const seo = {};

  if (form.seoTitle !== original.seoTitle) {
    seo.title = form.seoTitle;
  }

  if (form.seoDescription !== original.seoDescription) {
    seo.description = form.seoDescription;
  }

  if (Object.keys(seo).length) {
    product.seo = seo;
  }

  const originalVariants = new Map(
    editor.originalVariants.map((variant) => [
      variant._id,
      variant,
    ])
  );

  const savedVariants = new Map(
    (editor.product.variants || []).map((variant) => [
      getId(variant),
      variant,
    ])
  );

  const variants = [];

  for (const draft of editor.variants) {
    const previous = originalVariants.get(draft._id);
    const saved = savedVariants.get(draft._id);

    if (!previous || !saved) {
      throw new Error("Variant information is missing. Reload the product.");
    }

    const changes = {};

    for (const field of [
      "sku",
      "size",
      "barcode",
      "active",
      ...NUMBER_FIELDS.map(([key]) => key),
    ]) {
      if (draft[field] !== previous[field]) {
        changes[field] = draft[field];
      }
    }

    const color = {};

    for (const [field, key] of [
      ["colorName", "name"],
      ["colorSlug", "slug"],
      ["colorHex", "hex"],
    ]) {
      if (draft[field] !== previous[field]) {
        color[key] = draft[field];
      }
    }

    if (Object.keys(color).length) {
      changes.color = color;
    }

    if (!Object.keys(changes).length) continue;

    if (Object.prototype.hasOwnProperty.call(changes, "stock")) {
      changes.expectedStock = Number(saved.stock || 0);
      changes.expectedReservedStock = Number(saved.reservedStock || 0);
    }

    variants.push({
      _id: draft._id,
      expectedUpdatedAt: saved.updatedAt,
      ...changes,
    });
  }

  return {
    expectedUpdatedAt: editor.product.updatedAt,
    product,
    variants,
  };
}

function TextField({
  label,
  value,
  onChange,
  required = false,
  maxLength,
  minLength,
  rows,
}) {
  const shared = {
    value,
    onChange: (event) => onChange(event.target.value),
    required,
    maxLength,
    minLength,
    className: inputClass,
  };

  return (
    <label className="block">
      <span className="text-sm font-semibold">{label}</span>

      {rows ? (
        <textarea {...shared} rows={rows} />
      ) : (
        <input {...shared} type="text" />
      )}
    </label>
  );
}

function ChoiceGroup({
  label,
  options,
  selected,
  onToggle,
}) {
  return (
    <fieldset>
      <legend className="text-sm font-semibold">{label}</legend>

      <div className="mt-3 flex flex-wrap gap-3">
        {options.map((value) => (
          <label
            key={value}
            className="flex items-center gap-2 border border-neutral-200 px-4 py-3 text-sm capitalize"
          >
            <input
              type="checkbox"
              checked={selected.includes(value)}
              onChange={() => onToggle(value)}
              className="h-4 w-4"
            />

            {value}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

function AdminProductEdit() {
  const { id } = useParams();

  const [reload, setReload] = useState(0);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState(null);

  const [editor, setEditor] = useState({
    key: "",
    product: null,
    form: null,
    originalForm: null,
    variants: [],
    originalVariants: [],
    error: "",
  });

  const [categoryState, setCategoryState] = useState({
    items: [],
    error: "",
  });

  const saveLock = useRef(false);
  const loadKey = JSON.stringify([id, reload]);
  const loading = editor.key !== loadKey;

  const dirty = Boolean(
    editor.product &&
      (
        different(editor.form, editor.originalForm) ||
        different(editor.variants, editor.originalVariants)
      )
  );

  useEffect(() => {
    const controller = new AbortController();

    async function loadProduct() {
      try {
        const result = await getAdminProductById(id, {
          signal: controller.signal,
        });

        if (controller.signal.aborted) return;

        if (!result.product) {
          throw new Error("The server did not return a product.");
        }

        setEditor(createEditorState(result.product, loadKey));
      } catch (error) {
        if (
          controller.signal.aborted ||
          error.code === "ERR_CANCELED"
        ) {
          return;
        }

        setEditor({
          key: loadKey,
          product: null,
          form: null,
          originalForm: null,
          variants: [],
          originalVariants: [],
          error: error.message || "The product could not be loaded.",
        });
      }
    }

    loadProduct();

    return () => {
      controller.abort();
    };
  }, [id, loadKey]);

  useEffect(() => {
    let active = true;

    async function loadCategories() {
      try {
        const items = await getCategories({ active: "all" });

        if (!active) return;

        setCategoryState({
          items: Array.isArray(items) ? items : [],
          error: "",
        });
      } catch (error) {
        if (!active) return;

        setCategoryState({
          items: [],
          error:
            error.response?.data?.message ||
            error.message ||
            "Category choices could not be loaded.",
        });
      }
    }

    loadCategories();

    return () => {
      active = false;
    };
  }, [reload]);

  useEffect(() => {
    if (!dirty && !saving) return;

    function warnBeforeClosing(event) {
      event.preventDefault();
      event.returnValue = "";
    }

    window.addEventListener("beforeunload", warnBeforeClosing);

    return () => {
      window.removeEventListener("beforeunload", warnBeforeClosing);
    };
  }, [dirty, saving]);

  function changeField(field, value) {
    setEditor((current) => ({
      ...current,
      form: {
        ...current.form,
        [field]: value,
      },
    }));

    setNotice(null);
  }

  function toggleChoice(field, value) {
    setEditor((current) => {
      const selected = current.form[field];

      return {
        ...current,
        form: {
          ...current.form,
          [field]: selected.includes(value)
            ? selected.filter((item) => item !== value)
            : [...selected, value],
        },
      };
    });

    setNotice(null);
  }

  function toggleCategory(categoryId) {
    setEditor((current) => {
      const selected = current.form.categoryIds;

      const next = selected.includes(categoryId)
        ? selected.filter((value) => value !== categoryId)
        : [...selected, categoryId];

      return {
        ...current,
        form: {
          ...current.form,
          categoryIds: next,
          primaryCategoryId: next.includes(current.form.primaryCategoryId)
            ? current.form.primaryCategoryId
            : next[0] || "",
        },
      };
    });

    setNotice(null);
  }

  function changeVariant(variantId, field, value) {
    setEditor((current) => ({
      ...current,
      variants: current.variants.map((variant) =>
        variant._id === variantId
          ? { ...variant, [field]: value }
          : variant
      ),
    }));

    setNotice(null);
  }

  function reloadProduct() {
    if (saveLock.current) return;

    if (
      dirty &&
      !window.confirm("Discard your unsaved changes and reload?")
    ) {
      return;
    }

    setNotice(null);
    setReload((current) => current + 1);
  }

  function handleLeave(event) {
    if (saveLock.current) {
      event.preventDefault();
      return;
    }

    if (
      dirty &&
      !window.confirm("Leave this page and discard unsaved changes?")
    ) {
      event.preventDefault();
    }
  }

  async function handleSave(event) {
    event.preventDefault();

    if (saveLock.current || loading || !editor.product) return;

    setNotice(null);

    if (!editor.form.genders.length || !editor.form.ageGroups.length) {
      setNotice({
        type: "error",
        message: "Select at least one gender and one age group.",
      });
      return;
    }

    if (
      !editor.form.categoryIds.length ||
      !editor.form.categoryIds.includes(editor.form.primaryCategoryId)
    ) {
      setNotice({
        type: "error",
        message: "Select categories and a primary category.",
      });
      return;
    }

    let payload;

    try {
      payload = buildChanges(editor);
    } catch (error) {
      setNotice({ type: "error", message: error.message });
      return;
    }

    if (
      !Object.keys(payload.product).length &&
      !payload.variants.length
    ) {
      setNotice({
        type: "success",
        message: "There are no changes to save.",
      });
      return;
    }

    if (payload.variants.length > 200) {
      setNotice({
        type: "error",
        message: "Edit no more than 200 variants in one save.",
      });
      return;
    }

    if (
      payload.product.status === "archived" &&
      !window.confirm(
        "Archive this product? It will be hidden from the storefront, but its records and images will remain."
      )
    ) {
      return;
    }

    saveLock.current = true;
    setSaving(true);

    try {
      const result = await updateAdminProduct(id, payload);

      if (!result.product) {
        throw new Error(
          "The save returned no product. Reload to check the current state."
        );
      }

      setEditor(createEditorState(result.product, loadKey));

      setNotice({
        type: "success",
        message: "Product changes saved successfully.",
      });
    } catch (error) {
      setNotice({
        type: "error",
        message:
          error.status === 409
            ? `${error.message} Your entries are still here. Copy anything you need before reloading.`
            : error.message || "The product could not be saved.",
      });
    } finally {
      saveLock.current = false;
      setSaving(false);
    }
  }

  const categoryMap = new Map();

  for (const category of categoryState.items) {
    categoryMap.set(getId(category), category);
  }

  // Retain assigned categories even if category loading fails.
  for (const category of editor.product?.categories || []) {
    const categoryId = getId(category);

    if (!categoryMap.has(categoryId)) {
      categoryMap.set(
        categoryId,
        typeof category === "object"
          ? category
          : { _id: categoryId, name: categoryId }
      );
    }
  }

  const categoryChoices = [...categoryMap.values()];
  const originallyAssigned = editor.originalForm?.categoryIds || [];

  const savedVariantMap = new Map(
    (editor.product?.variants || []).map((variant) => [
      getId(variant),
      variant,
    ])
  );

  const form = editor.form;

  const buttonClass =
    "inline-flex items-center justify-center gap-2 border border-neutral-300 bg-white px-5 py-3 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-40";

  return (
    <main className="min-h-screen bg-neutral-100 px-4 py-10 sm:px-7 lg:px-10">
      <div className="mx-auto max-w-7xl">
        <header className="flex flex-col justify-between gap-5 border-b border-neutral-300 pb-7 sm:flex-row sm:items-end">
          <div>
            <p className="text-xs font-semibold tracking-[0.3em] text-amber-700">
              ÉLÉGANCE ADMIN
            </p>

            <h1 className="mt-3 font-serif text-4xl">
              Edit Product
            </h1>

            {!loading && editor.product && (
              <p className="mt-3 text-neutral-600">
                {editor.product.name}
              </p>
            )}
          </div>

          <div className="flex flex-wrap gap-3">
            <Link
              to="/admin/products"
              onClick={handleLeave}
              className={buttonClass}
            >
              <ArrowLeft size={17} />
              Products
            </Link>

            <button
              type="button"
              onClick={reloadProduct}
              disabled={saving || loading}
              className={buttonClass}
            >
              <RefreshCw size={17} />
              Reload
            </button>
          </div>
        </header>

        {notice && (
          <div
            role={notice.type === "error" ? "alert" : "status"}
            className={`mt-6 flex gap-3 border p-5 ${
              notice.type === "error"
                ? "border-red-200 bg-red-50 text-red-800"
                : "border-emerald-200 bg-emerald-50 text-emerald-800"
            }`}
          >
            {notice.type === "error" ? (
              <AlertCircle className="shrink-0" size={21} />
            ) : (
              <CheckCircle2 className="shrink-0" size={21} />
            )}

            <p className="text-sm">{notice.message}</p>
          </div>
        )}

        {loading ? (
          <div
            role="status"
            className="mt-8 flex min-h-64 items-center justify-center bg-white"
          >
            <LoaderCircle className="animate-spin" />
            <span className="ml-3">Loading product...</span>
          </div>
        ) : editor.error ? (
          <div
            role="alert"
            className="mt-8 border border-red-200 bg-red-50 p-6 text-red-800"
          >
            {editor.error}
          </div>
        ) : form ? (
          <form onSubmit={handleSave} className="mt-8">
            <fieldset disabled={saving} className="space-y-7">
              <legend className="sr-only">Product editing form</legend>

              <section className="border border-neutral-200 bg-white p-5 sm:p-7">
                <h2 className="font-serif text-2xl">
                  Product details
                </h2>

                <div className="mt-6 grid gap-5 sm:grid-cols-2">
                  <TextField
                    label="Product name"
                    value={form.name}
                    onChange={(value) => changeField("name", value)}
                    required
                    maxLength={150}
                  />

                  <TextField
                    label="Product slug"
                    value={form.slug}
                    onChange={(value) => changeField("slug", value)}
                    required
                  />

                  <TextField
                    label="Brand"
                    value={form.brandName}
                    onChange={(value) => changeField("brandName", value)}
                    required
                    maxLength={100}
                  />

                  <TextField
                    label="Collection"
                    value={form.collectionName}
                    onChange={(value) => changeField("collectionName", value)}
                    maxLength={120}
                  />

                  <label>
                    <span className="text-sm font-semibold">
                      Publishing status
                    </span>

                    <select
                      value={form.status}
                      onChange={(event) =>
                        changeField("status", event.target.value)
                      }
                      className={inputClass}
                    >
                      <option value="draft">Draft</option>
                      <option value="published">Published</option>
                      <option value="archived">Archived</option>
                    </select>
                  </label>
                </div>

                <p className="mt-4 text-xs text-amber-800">
                  Changing the slug changes the product’s storefront URL.
                  Draft and archived products are hidden from customers.
                </p>

                <div className="mt-5 space-y-5">
                  <TextField
                    label="Short description"
                    value={form.shortDescription}
                    onChange={(value) =>
                      changeField("shortDescription", value)
                    }
                    required
                    minLength={10}
                    maxLength={250}
                    rows={3}
                  />

                  <TextField
                    label="Full description"
                    value={form.description}
                    onChange={(value) => changeField("description", value)}
                    required
                    minLength={30}
                    maxLength={5000}
                    rows={6}
                  />
                </div>
              </section>

              <section className="border border-neutral-200 bg-white p-5 sm:p-7">
                <h2 className="font-serif text-2xl">
                  Audience and categories
                </h2>

                <div className="mt-6 space-y-6">
                  <ChoiceGroup
                    label="Gender"
                    options={GENDERS}
                    selected={form.genders}
                    onToggle={(value) => toggleChoice("genders", value)}
                  />

                  <ChoiceGroup
                    label="Age group"
                    options={AGE_GROUPS}
                    selected={form.ageGroups}
                    onToggle={(value) => toggleChoice("ageGroups", value)}
                  />
                </div>

                {categoryState.error && (
                  <p role="alert" className="mt-5 text-sm text-amber-800">
                    {categoryState.error} Existing assignments are retained.
                  </p>
                )}

                <div className="mt-6 max-h-72 overflow-y-auto border border-neutral-200">
                  {categoryChoices.map((category) => {
                    const categoryId = getId(category);

                    const unavailable =
                      category.isActive === false &&
                      !originallyAssigned.includes(categoryId);

                    return (
                      <label
                        key={categoryId}
                        className="flex items-center gap-3 border-b border-neutral-100 px-4 py-3 text-sm last:border-0"
                      >
                        <input
                          type="checkbox"
                          checked={form.categoryIds.includes(categoryId)}
                          disabled={unavailable}
                          onChange={() => toggleCategory(categoryId)}
                          className="h-4 w-4"
                        />

                        <span className="break-all">
                          {category.path || category.name}
                          {category.isActive === false ? " (inactive)" : ""}
                        </span>
                      </label>
                    );
                  })}
                </div>

                <label className="mt-5 block">
                  <span className="text-sm font-semibold">
                    Primary category
                  </span>

                  <select
                    value={form.primaryCategoryId}
                    onChange={(event) =>
                      changeField("primaryCategoryId", event.target.value)
                    }
                    required
                    className={inputClass}
                  >
                    <option value="">Select primary category</option>

                    {form.categoryIds.map((categoryId) => {
                      const category = categoryMap.get(categoryId);

                      return (
                        <option key={categoryId} value={categoryId}>
                          {category?.path || category?.name || categoryId}
                        </option>
                      );
                    })}
                  </select>
                </label>
              </section>

              <section className="border border-neutral-200 bg-white p-5 sm:p-7">
                <h2 className="font-serif text-2xl">
                  Existing images
                </h2>

                <p className="mt-3 text-sm text-neutral-500">
                  Images are read-only in this stage. Saving this form does
                  not replace or delete them.
                </p>

                <div className="mt-5 grid grid-cols-2 gap-4 sm:grid-cols-4 lg:grid-cols-6">
                  {(editor.product.media || [])
                    .filter((media) => media.type === "image" && media.url)
                    .map((media, index) => (
                      <figure key={`${media.url}-${index}`}>
                        <img
                          src={media.url}
                          alt={media.alt || editor.product.name}
                          loading="lazy"
                          className="aspect-[3/4] w-full border border-neutral-200 bg-neutral-100 object-cover"
                        />

                        {media.isPrimary && (
                          <figcaption className="mt-2 text-xs font-semibold text-amber-700">
                            Primary image
                          </figcaption>
                        )}
                      </figure>
                    ))}
                </div>
              </section>

              <section className="border border-neutral-200 bg-white p-5 sm:p-7">
                <h2 className="font-serif text-2xl">
                  Variants and inventory
                </h2>

                <p className="mt-3 text-sm leading-6 text-neutral-500">
                  Edit existing variants below. Disable a variant using its
                  Active checkbox rather than deleting it. Reserved stock
                  cannot be edited here.
                </p>

                {editor.variants.length === 0 && (
                  <p className="mt-5 text-sm text-neutral-500">
                    This product has no variants.
                  </p>
                )}

                <div className="mt-6 space-y-5">
                  {editor.variants.map((variant) => {
                    const saved = savedVariantMap.get(variant._id);
                    const reserved = Number(saved?.reservedStock || 0);

                    const available = Math.max(
                      (Number(variant.stock) || 0) - reserved,
                      0
                    );

                    return (
                      <details
                        key={variant._id}
                        className="border border-neutral-200"
                        open
                      >
                        <summary className="cursor-pointer bg-neutral-50 px-4 py-4 font-semibold">
                          {variant.colorName || "Colour"} /{" "}
                          {variant.size || "Size"} — {variant.sku}
                        </summary>

                        <div className="p-4">
                          <p className="mb-5 text-xs text-neutral-500">
                            Reserved: {reserved} · Available after edit:{" "}
                            {available} · ID: {variant._id}
                          </p>

                          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                            {[
                              ["sku", "SKU", 100],
                              ["size", "Size", 30],
                              ["colorName", "Colour name", 100],
                              ["colorSlug", "Colour slug", 120],
                              ["colorHex", "Colour hex (#RRGGBB)", 7],
                              ["barcode", "Barcode", 100],
                            ].map(([key, label, maxLength]) => (
                              <TextField
                                key={key}
                                label={label}
                                value={variant[key]}
                                maxLength={maxLength}
                                required={
                                  !["colorHex", "barcode"].includes(key)
                                }
                                onChange={(value) =>
                                  changeVariant(variant._id, key, value)
                                }
                              />
                            ))}

                            {NUMBER_FIELDS.map(([key, label, step]) => (
                              <label key={key}>
                                <span className="text-sm font-semibold">
                                  {label}
                                </span>

                                <input
                                  type="number"
                                  min="0"
                                  step={step}
                                  required
                                  value={variant[key]}
                                  onChange={(event) =>
                                    changeVariant(
                                      variant._id,
                                      key,
                                      event.target.value
                                    )
                                  }
                                  className={inputClass}
                                />
                              </label>
                            ))}
                          </div>

                          <label className="mt-5 flex items-center gap-3 text-sm font-semibold">
                            <input
                              type="checkbox"
                              checked={variant.active}
                              onChange={(event) =>
                                changeVariant(
                                  variant._id,
                                  "active",
                                  event.target.checked
                                )
                              }
                              className="h-5 w-5"
                            />
                            Active variant
                          </label>
                        </div>
                      </details>
                    );
                  })}
                </div>
              </section>

              <section className="border border-neutral-200 bg-white p-5 sm:p-7">
                <h2 className="font-serif text-2xl">
                  Details and discovery
                </h2>

                <div className="mt-6 grid gap-5 sm:grid-cols-2">
                  {[
                    ["occasions", "Occasions (comma-separated)"],
                    ["fabrics", "Fabrics (comma-separated)"],
                    ["tags", "Tags (comma-separated)"],
                    ["fit", "Fit"],
                    ["pattern", "Pattern"],
                    ["neckline", "Neckline"],
                    ["sleeveLength", "Sleeve length"],
                    ["closure", "Closure"],
                    ["countryOfOrigin", "Country of origin"],
                  ].map(([key, label]) => (
                    <TextField
                      key={key}
                      label={label}
                      value={form[key]}
                      maxLength={
                        ["fit", "pattern"].includes(key) ? 100 : undefined
                      }
                      onChange={(value) => changeField(key, value)}
                    />
                  ))}
                </div>

                <div className="mt-5">
                  <TextField
                    label="Care instructions (one per line)"
                    value={form.careInstructions}
                    rows={4}
                    onChange={(value) =>
                      changeField("careInstructions", value)
                    }
                  />
                </div>

                <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  {PRODUCT_FLAGS.map(([key, label]) => (
                    <label
                      key={key}
                      className="flex items-center justify-between gap-3 border border-neutral-200 p-4 text-sm"
                    >
                      {label}

                      <input
                        type="checkbox"
                        checked={form[key]}
                        onChange={(event) =>
                          changeField(key, event.target.checked)
                        }
                        className="h-5 w-5"
                      />
                    </label>
                  ))}
                </div>
              </section>

              <section className="border border-neutral-200 bg-white p-5 sm:p-7">
                <h2 className="font-serif text-2xl">
                  Search engine information
                </h2>

                <div className="mt-6 space-y-5">
                  <TextField
                    label="SEO title"
                    value={form.seoTitle}
                    maxLength={70}
                    onChange={(value) => changeField("seoTitle", value)}
                  />

                  <TextField
                    label="SEO description"
                    value={form.seoDescription}
                    maxLength={170}
                    rows={3}
                    onChange={(value) =>
                      changeField("seoDescription", value)
                    }
                  />
                </div>
              </section>

              <div className="sticky bottom-4 z-20 flex flex-col justify-between gap-4 border border-neutral-300 bg-white/95 p-5 shadow-lg backdrop-blur sm:flex-row sm:items-center">
                <p className="text-sm text-neutral-600">
                  {saving
                    ? "Saving changes..."
                    : dirty
                      ? "You have unsaved changes."
                      : "No unsaved changes."}
                </p>

                <button
                  type="submit"
                  disabled={saving || !dirty}
                  className="inline-flex items-center justify-center gap-3 bg-neutral-950 px-7 py-4 text-sm font-semibold text-white hover:bg-amber-800 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  {saving ? (
                    <LoaderCircle size={18} className="animate-spin" />
                  ) : (
                    <Save size={18} />
                  )}

                  {saving ? "Saving..." : "Save changes"}
                </button>
              </div>
            </fieldset>
          </form>
        ) : null}
      </div>
    </main>
  );
}

export default AdminProductEdit;