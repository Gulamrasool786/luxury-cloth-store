import {
  Check,
  RotateCcw,
  SlidersHorizontal,
} from "lucide-react";

const genderOptions = [
  { label: "All genders", value: "" },
  { label: "Women", value: "women" },
  { label: "Men", value: "men" },
  { label: "Kids", value: "kids" },
  { label: "Unisex", value: "unisex" },
];

const ageGroupOptions = [
  { label: "All ages", value: "" },
  { label: "Newborn", value: "newborn" },
  { label: "Toddler", value: "toddler" },
  { label: "Children", value: "child" },
  { label: "Teen", value: "teen" },
  { label: "Adults", value: "adult" },
];

function flattenCategoryChildren(children = [], depth = 0) {
  return children.flatMap((category) => [
    {
      _id: category._id,
      name: category.name,
      path: category.path,
      depth,
    },
    ...flattenCategoryChildren(
      category.children || [],
      depth + 1
    ),
  ]);
}

function humanize(value = "") {
  return String(value)
    .replaceAll("-", " ")
    .replaceAll("_", " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function CheckOption({
  label,
  checked,
  onChange,
  disabled = false,
}) {
  return (
    <label
      className={`flex items-center justify-between gap-4 py-1 ${
        disabled ? "cursor-default" : "cursor-pointer"
      }`}
    >
      <span
        className={
          checked
            ? "text-sm font-semibold text-neutral-950"
            : "text-sm text-neutral-600"
        }
      >
        {label}
      </span>

      <input
        type="checkbox"
        checked={checked}
        disabled={disabled}
        onChange={(event) => onChange(event.target.checked)}
        className="peer sr-only"
      />

      <span
        aria-hidden="true"
        className={`flex h-5 w-5 shrink-0 items-center justify-center border transition peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-amber-700 ${
          checked
            ? "border-neutral-950 bg-neutral-950 text-white"
            : "border-neutral-300 bg-white"
        }`}
      >
        {checked && <Check size={12} />}
      </span>
    </label>
  );
}

function ProductFilters({
  fixedGender = "",
  fixedNewArrival = false,

  selectedGender = "",
  selectedAgeGroup = "",
  selectedCategory = "",

  selectedSizes = [],
  selectedColors = [],
  selectedFabrics = [],
  selectedBrands = [],
  selectedCollections = [],
  selectedOccasions = [],

  availableOnly = false,
  newArrivalOnly = false,
  bestSellerOnly = false,
  limitedEditionOnly = false,

  categoryTree = [],

  filterOptions = {
    sizes: [],
    colors: [],
    fabrics: [],
    occasions: [],
    brands: [],
    collections: [],
  },

  minPriceInput = "",
  maxPriceInput = "",

  onGenderChange,
  onAgeGroupChange,
  onCategoryChange,

  onSizeToggle,
  onColorToggle,
  onFabricToggle,
  onBrandToggle,
  onCollectionToggle,
  onOccasionToggle,

  onAvailableChange,
  onNewArrivalChange,
  onBestSellerChange,
  onLimitedEditionChange,

  onMinPriceChange,
  onMaxPriceChange,
  onApplyPrice,
  onClearFilters,
}) {
  const sizes = Array.isArray(filterOptions?.sizes)
    ? filterOptions.sizes
    : [];

  const colors = Array.isArray(filterOptions?.colors)
    ? filterOptions.colors
    : [];

  const fabrics = Array.isArray(filterOptions?.fabrics)
    ? filterOptions.fabrics
    : [];

  const brands = Array.isArray(filterOptions?.brands)
    ? filterOptions.brands
    : [];

  const collections = Array.isArray(filterOptions?.collections)
    ? filterOptions.collections
    : [];

  const occasions = Array.isArray(filterOptions?.occasions)
    ? filterOptions.occasions
    : [];

  return (
    <div>
      {/* FILTER HEADER */}
      <div className="flex items-center justify-between border-b border-neutral-200 pb-5">
        <div className="flex items-center gap-3">
          <SlidersHorizontal size={19} />

          <h2 className="font-semibold text-neutral-950">
            Filters
          </h2>
        </div>

        <button
          type="button"
          onClick={onClearFilters}
          className="flex items-center gap-2 text-xs font-semibold text-amber-700 transition hover:text-amber-900"
        >
          <RotateCcw size={14} />
          Clear
        </button>
      </div>

      {/* GENDER */}
      {!fixedGender && (
        <section className="border-b border-neutral-200 py-6">
          <h3 className="text-xs font-semibold uppercase tracking-[0.18em] text-neutral-950">
            Gender
          </h3>

          <div className="mt-4 space-y-3">
            {genderOptions.map((option) => {
              const isSelected =
                selectedGender === option.value;

              return (
                <label
                  key={option.value || "all-genders"}
                  className="flex cursor-pointer items-center justify-between gap-4"
                >
                  <span
                    className={
                      isSelected
                        ? "text-sm font-semibold text-neutral-950"
                        : "text-sm text-neutral-600"
                    }
                  >
                    {option.label}
                  </span>

                  <input
                    type="radio"
                    name="gender"
                    value={option.value}
                    checked={isSelected}
                    onChange={() => onGenderChange(option.value)}
                    className="sr-only"
                  />

                  <span
                    className={`flex h-5 w-5 items-center justify-center rounded-full border ${
                      isSelected
                        ? "border-neutral-950 bg-neutral-950 text-white"
                        : "border-neutral-300 bg-white"
                    }`}
                  >
                    {isSelected && <Check size={12} />}
                  </span>
                </label>
              );
            })}
          </div>
        </section>
      )}

      {/* AGE GROUP */}
      <section className="border-b border-neutral-200 py-6">
        <h3 className="text-xs font-semibold uppercase tracking-[0.18em] text-neutral-950">
          Age group
        </h3>

        <div className="mt-4 space-y-3">
          {ageGroupOptions.map((option) => {
            const isSelected =
              selectedAgeGroup === option.value;

            return (
              <label
                key={option.value || "all-ages"}
                className="flex cursor-pointer items-center justify-between gap-4"
              >
                <span
                  className={
                    isSelected
                      ? "text-sm font-semibold text-neutral-950"
                      : "text-sm text-neutral-600"
                  }
                >
                  {option.label}
                </span>

                <input
                  type="radio"
                  name="ageGroup"
                  value={option.value}
                  checked={isSelected}
                  onChange={() => onAgeGroupChange(option.value)}
                  className="sr-only"
                />

                <span
                  className={`flex h-5 w-5 items-center justify-center rounded-full border ${
                    isSelected
                      ? "border-neutral-950 bg-neutral-950 text-white"
                      : "border-neutral-300 bg-white"
                  }`}
                >
                  {isSelected && <Check size={12} />}
                </span>
              </label>
            );
          })}
        </div>
      </section>

      {/* CATEGORY */}
      <section className="border-b border-neutral-200 py-6">
        <label
          htmlFor="category-filter"
          className="text-xs font-semibold uppercase tracking-[0.18em] text-neutral-950"
        >
          Category
        </label>

        <select
          id="category-filter"
          value={selectedCategory}
          onChange={(event) => onCategoryChange(event.target.value)}
          className="mt-4 w-full border border-neutral-300 bg-white px-4 py-3 text-sm text-neutral-800 outline-none transition focus:border-neutral-950"
        >
          <option value="">All categories</option>

          {categoryTree
            .filter(
              (root) =>
                !selectedGender || root.slug === selectedGender
            )
            .map((root) => {
              const categoryOptions = flattenCategoryChildren(
                root.children || []
              );

              if (categoryOptions.length === 0) {
                return null;
              }

              return (
                <optgroup key={root._id} label={root.name}>
                  {categoryOptions.map((category) => (
                    <option
                      key={category._id}
                      value={category.path}
                    >
                      {"— ".repeat(category.depth)}
                      {category.name}
                    </option>
                  ))}
                </optgroup>
              );
            })}
        </select>
      </section>

      {/* SIZE */}
      {sizes.length > 0 && (
        <section className="border-b border-neutral-200 py-6">
          <h3 className="text-xs font-semibold uppercase tracking-[0.18em] text-neutral-950">
            Size
          </h3>

          <div className="mt-4 flex flex-wrap gap-2">
            {sizes.map((size) => {
              const value = String(size).trim().toUpperCase();
              const isSelected = selectedSizes.includes(value);

              return (
                <button
                  key={value}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => onSizeToggle(value)}
                  className={`min-w-11 border px-3 py-2 text-xs font-semibold transition ${
                    isSelected
                      ? "border-neutral-950 bg-neutral-950 text-white"
                      : "border-neutral-300 bg-white text-neutral-700 hover:border-neutral-950"
                  }`}
                >
                  {value}
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* COLOUR */}
      {colors.length > 0 && (
        <section className="border-b border-neutral-200 py-6">
          <h3 className="text-xs font-semibold uppercase tracking-[0.18em] text-neutral-950">
            Colour
          </h3>

          <div className="mt-4 space-y-3">
            {colors.map((color) => {
              const value = String(color?.slug || "")
                .trim()
                .toLowerCase();

              if (!value) {
                return null;
              }

              const isSelected = selectedColors.includes(value);

              return (
                <button
                  key={value}
                  type="button"
                  aria-pressed={isSelected}
ۃ                  onClick={() => onColorToggle(value)}
                  className="flex w-full items-center justify-between gap-4 text-left"
                >
                  <span className="flex items-center gap-3">
                    <span
                      className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border ${
                        isSelected
                          ? "ring-2 ring-neutral-950 ring-offset-2"
                          : "border-neutral-300"
                      }`}
                      style={{
                        backgroundColor: color.hex || "#d6d3d1",
                      }}
                    />

                    <span
                      className={
                        isSelected
                          ? "text-sm font-semibold text-neutral-950"
                          : "text-sm text-neutral-600"
                      }
                    >
                      {color.name || humanize(value)}
                    </span>
                  </span>

                  {isSelected && <Check size={16} />}
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* PRICE RANGE */}
      <section className="border-b border-neutral-200 py-6">
        <h3 className="text-xs font-semibold uppercase tracking-[0.18em] text-neutral-950">
          Price range
        </h3>

        <div className="mt-4 grid grid-cols-2 gap-3">
          <label>
            <span className="text-xs text-neutral-500">
              Minimum
            </span>

            <input
              type="number"
              min="0"
              value={minPriceInput}
              onChange={(event) =>
                onMinPriceChange(event.target.value)
              }
              placeholder="₹0"
              className="mt-2 w-full border border-neutral-300 bg-white px-3 py-3 text-sm outline-none focus:border-neutral-950"
            />
          </label>

          <label>
            <span className="text-xs text-neutral-500">
              Maximum
            </span>

            <input
              type="number"
              min="0"
              value={maxPriceInput}
              onChange={(event) =>
                onMaxPriceChange(event.target.value)
              }
              placeholder="₹50,000"
              className="mt-2 w-full border border-neutral-300 bg-white px-3 py-3 text-sm outline-none focus:border-neutral-950"
            />
          </label>
        </div>

        <button
          type="button"
          onClick={onApplyPrice}
          className="mt-4 w-full border border-neutral-950 bg-neutral-950 px-4 py-3 text-sm font-semibold text-white transition hover:bg-amber-800"
        >
          Apply price
        </button>
      </section>

      {/* FABRIC */}
      {fabrics.length > 0 && (
        <section className="border-b border-neutral-200 py-6">
          <h3 className="text-xs font-semibold uppercase tracking-[0.18em] text-neutral-950">
            Fabric
          </h3>

          <div className="mt-4 space-y-3">
            {fabrics.map((fabric) => {
              const value = String(fabric).trim().toLowerCase();

              return (
                <CheckOption
                  key={value}
                  label={humanize(value)}
                  checked={selectedFabrics.includes(value)}
                  onChange={() => onFabricToggle(value)}
                />
              );
            })}
          </div>
        </section>
      )}

      {/* BRAND */}
      {brands.length > 0 && (
        <section className="border-b border-neutral-200 py-6">
          <h3 className="text-xs font-semibold uppercase tracking-[0.18em] text-neutral-950">
            Brand
          </h3>

          <div className="mt-4 space-y-3">
            {brands.map((brand) => {
              const value = String(brand?.slug || "")
                .trim()
                .toLowerCase();

              if (!value) {
                return null;
              }

              return (
                <CheckOption
                  key={value}
                  label={brand.name || humanize(value)}
                  checked={selectedBrands.includes(value)}
                  onChange={() => onBrandToggle(value)}
                />
              );
            })}
          </div>
        </section>
      )}

      {/* COLLECTION */}
      {collections.length > 0 && (
        <section className="border-b border-neutral-200 py-6">
          <h3 className="text-xs font-semibold uppercase tracking-[0.18em] text-neutral-950">
            Collection
          </h3>

          <div className="mt-4 space-y-3">
            {collections.map((collection) => {
              const value = String(collection?.slug || "")
                .trim()
                .toLowerCase();

              if (!value) {
                return null;
              }

              return (
                <CheckOption
                  key={value}
                  label={collection.name || humanize(value)}
                  checked={selectedCollections.includes(value)}
                  onChange={() => onCollectionToggle(value)}
                />
              );
            })}
          </div>
        </section>
      )}

      {/* OCCASION */}
      {occasions.length > 0 && (
        <section className="border-b border-neutral-200 py-6">
          <h3 className="text-xs font-semibold uppercase tracking-[0.18em] text-neutral-950">
            Occasion
          </h3>

          <div className="mt-4 space-y-3">
            {occasions.map((occasion) => {
              const value = String(occasion).trim().toLowerCase();

              return (
                <CheckOption
                  key={value}
                  label={humanize(value)}
                  checked={selectedOccasions.includes(value)}
                  onChange={() => onOccasionToggle(value)}
                />
              );
            })}
          </div>
        </section>
      )}

      {/* SPECIAL FLAGS */}
      <section className="border-b border-neutral-200 py-6">
        <h3 className="text-xs font-semibold uppercase tracking-[0.18em] text-neutral-950">
          Special
        </h3>

        <div className="mt-4 space-y-3">
          <div>
            <CheckOption
              label="New arrivals"
              checked={fixedNewArrival || newArrivalOnly}
              disabled={fixedNewArrival}
              onChange={onNewArrivalChange}
            />

            {fixedNewArrival && (
              <p className="mt-2 text-xs leading-5 text-neutral-500">
                This page always shows new arrivals.
              </p>
            )}
          </div>

          <CheckOption
            label="Best sellers"
            checked={bestSellerOnly}
            onChange={onBestSellerChange}
          />

          <CheckOption
            label="Limited edition"
            checked={limitedEditionOnly}
            onChange={onLimitedEditionChange}
          />
        </div>
      </section>

      {/* AVAILABILITY */}
      <section className="py-6">
        <label className="flex cursor-pointer items-center justify-between gap-4">
          <div>
            <p className="text-sm font-semibold text-neutral-950">
              In-stock only
            </p>

            <p className="mt-1 text-xs text-neutral-500">
              Hide unavailable products
            </p>
          </div>

          <input
            type="checkbox"
            checked={availableOnly}
            onChange={(event) =>
              onAvailableChange(event.target.checked)
            }
            className="sr-only"
          />

          <span
            className={`relative h-6 w-11 rounded-full transition ${
              availableOnly
                ? "bg-neutral-950"
                : "bg-neutral-300"
            }`}
          >
            <span
              className={`absolute top-1 h-4 w-4 rounded-full bg-white transition ${
                availableOnly ? "left-6" : "left-1"
              }`}
            />
          </span>
        </label>
      </section>
    </div>
  );
}

export default ProductFilters;