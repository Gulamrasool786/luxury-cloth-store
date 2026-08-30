import {
  AlertCircle,
  Check,
  ChevronDown,
  CirclePlus,
  CloudUpload,
  ImagePlus,
  LoaderCircle,
  PackagePlus,
  Plus,
  RotateCcw,
  Save,
  ShieldCheck,
  Trash2,
  X,
} from "lucide-react";
import {
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { Link } from "react-router-dom";

import { createAdminProduct } from "../services/adminProductService.js";
import { getCategoryTree } from "../services/categoryService.js";

const MAX_IMAGES = 8;
const MAX_IMAGE_SIZE = 8 * 1024 * 1024;

const allowedImageTypes = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
]);

const genderOptions = [
  {
    label: "Women",
    value: "women",
  },
  {
    label: "Men",
    value: "men",
  },
  {
    label: "Kids",
    value: "kids",
  },
  {
    label: "Unisex",
    value: "unisex",
  },
];

const ageGroupOptions = [
  {
    label: "Newborn",
    value: "newborn",
  },
  {
    label: "Toddler",
    value: "toddler",
  },
  {
    label: "Child",
    value: "child",
  },
  {
    label: "Teen",
    value: "teen",
  },
  {
    label: "Adult",
    value: "adult",
  },
];

const initialProductForm = {
  name: "",
  slug: "",
  brandName: "ÉLÉGANCE",
  collectionName: "",

  shortDescription: "",
  description: "",

  genders: [],
  ageGroups: [],

  categoryPaths: [],
  primaryCategoryPath: "",

  occasions: "",
  fabrics: "",
  tags: "",

  fit: "",
  pattern: "",

  neckline: "",
  sleeveLength: "",
  closure: "",
  countryOfOrigin: "India",

  careInstructions: "",

  status: "draft",

  isFeatured: false,
  isNewArrival: true,
  isBestSeller: false,
  isLimitedEdition: false,

  imageAlt: "",

  seoTitle: "",
  seoDescription: "",
  seoKeywords: "",
};

const initialVariantDefaults = {
  price: "",
  compareAtPrice: "",
  costPrice: "",
  stock: "1",
  lowStockThreshold: "5",
  weightGrams: "0",
};

function createRowId() {
  return `${Date.now()}-${Math.random()
    .toString(16)
    .slice(2)}`;
}

function createInitialColor() {
  return {
    id: createRowId(),
    name: "",
    hex: "#171717",
  };
}

function slugify(value = "") {
  return String(value)
    .trim()
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .replace(/-{2,}/g, "-");
}

function createSkuCode(value = "", fallback = "ITEM") {
  const code = slugify(value)
    .split("-")
    .filter(Boolean)
    .map((word) => word.slice(0, 3))
    .join("")
    .toUpperCase()
    .slice(0, 12);

  return code || fallback;
}

function createSku(
  productName,
  colorName,
  size,
  index
) {
  const productCode = createSkuCode(
    productName,
    "PRODUCT"
  );

  const colorCode = createSkuCode(
    colorName,
    "COLOR"
  ).slice(0, 5);

  const sizeCode = createSkuCode(
    size,
    "SIZE"
  ).slice(0, 6);

  return `ELG-${productCode}-${colorCode}-${sizeCode}-${String(
    index + 1
  ).padStart(2, "0")}`;
}

function splitCommaSeparated(value = "") {
  return [
    ...new Set(
      String(value)
        .split(",")
        .map((item) => item.trim())
        .filter(Boolean)
    ),
  ];
}

function splitLines(value = "") {
  return String(value)
    .split(/\r?\n/)
    .map((item) => item.trim())
    .filter(Boolean);
}

function flattenCategoryTree(
  categories = [],
  depth = 0,
  rootName = ""
) {
  return categories.flatMap((category) => {
    const currentRoot =
      rootName || category.name;

    return [
      {
        _id: category._id,
        name: category.name,
        slug: category.slug,
        path: category.path,
        depth,
        rootName: currentRoot,
      },

      ...flattenCategoryTree(
        category.children || [],
        depth + 1,
        currentRoot
      ),
    ];
  });
}

function FieldError({ message }) {
  if (!message) {
    return null;
  }

  return (
    <p className="mt-2 flex items-center gap-2 text-xs text-red-700">
      <AlertCircle size={14} />
      {message}
    </p>
  );
}

function AdminProductUpload() {
  const imageInputRef = useRef(null);

  const [adminKey, setAdminKey] =
    useState("");

  const [productForm, setProductForm] =
    useState(initialProductForm);

  const [colors, setColors] = useState([
    createInitialColor(),
  ]);

  const [sizesInput, setSizesInput] =
    useState("");

  const [
    variantDefaults,
    setVariantDefaults,
  ] = useState(initialVariantDefaults);

  const [variants, setVariants] =
    useState([]);

  const [images, setImages] = useState([]);

  const [
    primaryImageIndex,
    setPrimaryImageIndex,
  ] = useState(0);

  const [imagePreviews, setImagePreviews] =
    useState([]);

  const [categoryTree, setCategoryTree] =
    useState([]);

  const [
    categoriesStatus,
    setCategoriesStatus,
  ] = useState({
    loading: true,
    error: "",
  });

  const [formErrors, setFormErrors] =
    useState({});

  const [submitStatus, setSubmitStatus] =
    useState({
      loading: false,
      error: "",
      success: null,
    });

  useEffect(() => {
    let componentActive = true;

    async function loadCategories() {
      setCategoriesStatus({
        loading: true,
        error: "",
      });

      try {
        const data =
          await getCategoryTree("gender");

        if (!componentActive) {
          return;
        }

        setCategoryTree(data || []);

        setCategoriesStatus({
          loading: false,
          error: "",
        });
      } catch (error) {
        if (!componentActive) {
          return;
        }

        console.error(
          "Admin categories loading failed:",
          error
        );

        setCategoriesStatus({
          loading: false,
          error:
            error.response?.data?.message ||
            "Categories could not be loaded.",
        });
      }
    }

    loadCategories();

    return () => {
      componentActive = false;
    };
  }, []);

  useEffect(() => {
    const previews = images.map((file) => ({
      file,
      url: URL.createObjectURL(file),
    }));

    const updateTimer = window.setTimeout(()=>{
      setImagePreviews(previews);
    },0);

    return () => {
      window.clearTimeout(updateTimer);
      previews.forEach((preview)=>{
        URL.revokeObjectURL(preview.url);
      });
    };
  }, [images]);

  const flatCategories = useMemo(
    () => flattenCategoryTree(categoryTree),
    [categoryTree]
  );

  const selectedCategories = useMemo(
    () =>
      flatCategories.filter((category) =>
        productForm.categoryPaths.includes(
          category.path
        )
      ),
    [
      flatCategories,
      productForm.categoryPaths,
    ]
  );

  function updateProductField(
    field,
    value
  ) {
    setProductForm((currentForm) => ({
      ...currentForm,
      [field]: value,
    }));

    setFormErrors((currentErrors) => ({
      ...currentErrors,
      [field]: "",
    }));

    setSubmitStatus((currentStatus) => ({
      ...currentStatus,
      error: "",
      success: null,
    }));
  }

  function handleProductInput(event) {
    const {
      name,
      value,
      type,
      checked,
    } = event.target;

    updateProductField(
      name,
      type === "checkbox"
        ? checked
        : value
    );
  }

  function toggleArrayValue(
    field,
    value
  ) {
    setProductForm((currentForm) => {
      const currentValues =
        currentForm[field];

      const alreadySelected =
        currentValues.includes(value);

      return {
        ...currentForm,

        [field]: alreadySelected
          ? currentValues.filter(
              (item) => item !== value
            )
          : [...currentValues, value],
      };
    });

    setFormErrors((currentErrors) => ({
      ...currentErrors,
      [field]: "",
    }));
  }

  function toggleCategory(categoryPath) {
    setProductForm((currentForm) => {
      const alreadySelected =
        currentForm.categoryPaths.includes(
          categoryPath
        );

      const nextCategoryPaths =
        alreadySelected
          ? currentForm.categoryPaths.filter(
              (path) =>
                path !== categoryPath
            )
          : [
              ...currentForm.categoryPaths,
              categoryPath,
            ];

      const nextPrimaryCategory =
        nextCategoryPaths.includes(
          currentForm.primaryCategoryPath
        )
          ? currentForm.primaryCategoryPath
          : nextCategoryPaths[0] || "";

      return {
        ...currentForm,
        categoryPaths: nextCategoryPaths,
        primaryCategoryPath:
          nextPrimaryCategory,
      };
    });

    setFormErrors((currentErrors) => ({
      ...currentErrors,
      categoryPaths: "",
      primaryCategoryPath: "",
    }));
  }

  function addColor() {
    setColors((currentColors) => [
      ...currentColors,
      createInitialColor(),
    ]);
  }

  function updateColor(
    colorId,
    field,
    value
  ) {
    setColors((currentColors) =>
      currentColors.map((color) =>
        color.id === colorId
          ? {
              ...color,
              [field]: value,
            }
          : color
      )
    );
  }

  function removeColor(colorId) {
    setColors((currentColors) => {
      if (currentColors.length === 1) {
        return currentColors;
      }

      return currentColors.filter(
        (color) => color.id !== colorId
      );
    });
  }

  function generateVariants() {
    const validColors = colors
      .map((color) => ({
        name: color.name.trim(),
        hex: color.hex || "#d6d3d1",
      }))
      .filter((color) => color.name);

    const sizes = splitCommaSeparated(
      sizesInput
    ).map((size) => size.toUpperCase());

    const errors = {};

    if (validColors.length === 0) {
      errors.colors =
        "Add at least one colour name.";
    }

    if (sizes.length === 0) {
      errors.sizes =
        "Enter at least one size.";
    }

    if (!productForm.name.trim()) {
      errors.name =
        "Enter the product name before generating SKUs.";
    }

    if (Object.keys(errors).length > 0) {
      setFormErrors((currentErrors) => ({
        ...currentErrors,
        ...errors,
      }));

      return;
    }

    const existingVariantMap = new Map(
      variants.map((variant) => [
        `${slugify(
          variant.color.name
        )}:${variant.size}`,
        variant,
      ])
    );

    let generatedIndex = 0;

    const generatedVariants =
      validColors.flatMap((color) =>
        sizes.map((size) => {
          const key = `${slugify(
            color.name
          )}:${size}`;

          const existingVariant =
            existingVariantMap.get(key);

          const variant =
            existingVariant || {
              _key: createRowId(),

              sku: createSku(
                productForm.name,
                color.name,
                size,
                generatedIndex
              ),

              color: {
                name: color.name,
                slug: slugify(color.name),
                hex: color.hex,
              },

              size,

              price:
                variantDefaults.price,

              compareAtPrice:
                variantDefaults.compareAtPrice,

              costPrice:
                variantDefaults.costPrice,

              stock:
                variantDefaults.stock,

              lowStockThreshold:
                variantDefaults.lowStockThreshold,

              barcode: "",

              weightGrams:
                variantDefaults.weightGrams,

              imageIndexes: [],

              imageAlt: "",

              active: true,
            };

          generatedIndex += 1;

          return {
            ...variant,

            color: {
              ...variant.color,
              name: color.name,
              slug: slugify(color.name),
              hex: color.hex,
            },

            size,

            price:
              variantDefaults.price,
            compareAtPrice:
              variantDefaults.compareAtPrice,

            constPrice:
              variantDefaults.constPrice,

            stock:
             variantDefaults.stock,
            lowStockThreshold:
              variantDefaults.lowStockThreshold,

            weightGrams:
              variant.weightGrams ??
              variantDefaults.weightGrams,
            barcode:
             variant.barcode || "",

            imageIndexes:
              Array.isArray(
                variant.imageIndexes
              )
                ? variant.imageIndexes
                : [],

            imageAlt:
              variant.imageAlt || "",
          };
        })
      );

    setVariants(generatedVariants);

    setFormErrors((currentErrors) => ({
      ...currentErrors,
      variants: "",
      colors: "",
      sizes: "",
    }));
  }

  function updateVariant(
    variantKey,
    field,
    value
  ) {
    setVariants((currentVariants) =>
      currentVariants.map((variant) => {
        if (variant._key !== variantKey) {
          return variant;
        }

        if (field === "colorName") {
          return {
            ...variant,
            color: {
              ...variant.color,
              name: value,
            },
          };
        }

        if (field === "colorHex") {
          return {
            ...variant,
            color: {
              ...variant.color,
              hex: value,
            },
          };
        }

        return {
          ...variant,
          [field]: value,
        };
      })
    );

    setFormErrors((currentErrors) => ({
      ...currentErrors,
      variants: "",
    }));
  }

  function removeVariant(variantKey) {
    setVariants((currentVariants) =>
      currentVariants.filter(
        (variant) =>
          variant._key !== variantKey
      )
    );
  }

  const variantColorGroups = useMemo(() => {
    const groups = new Map();

    variants.forEach((variant) => {
      const colorName =
        variant.color?.name?.trim();

      if (!colorName) {
        return;
      }

      const colorSlug = slugify(colorName);

      if (!groups.has(colorSlug)) {
        groups.set(colorSlug, {
          slug: colorSlug,
          name: colorName,
          hex:
            variant.color?.hex ||
            "#d6d3d1",
        });
      }
    });

    return [...groups.values()];
  }, [variants]);

  function isImageSelectedForColor(
    colorSlug,
    imageIndex
  ) {
    const matchingVariants =
      variants.filter(
        (variant) =>
          slugify(
            variant.color?.name
          ) === colorSlug
      );

    if (matchingVariants.length === 0) {
      return false;
    }

    return matchingVariants.every(
      (variant) =>
        Array.isArray(
          variant.imageIndexes
        ) &&
        variant.imageIndexes.includes(
          imageIndex
        )
    );
  }

  function toggleImageForColor(
    colorSlug,
    imageIndex
  ) {
    const removeFromColor =
      isImageSelectedForColor(
        colorSlug,
        imageIndex
      );

    setVariants((currentVariants) =>
      currentVariants.map((variant) => {
        if (
          slugify(
            variant.color?.name
          ) !== colorSlug
        ) {
          return variant;
        }

        const currentIndexes =
          Array.isArray(
            variant.imageIndexes
          )
            ? variant.imageIndexes
            : [];

        let nextIndexes;

        if (removeFromColor) {
          nextIndexes =
            currentIndexes.filter(
              (index) =>
                index !== imageIndex
            );
        } else {
          nextIndexes =
            currentIndexes.includes(
              imageIndex
            )
              ? currentIndexes
              : [
                  ...currentIndexes,
                  imageIndex,
                ].sort(
                  (
                    first,
                    second
                  ) =>
                    first - second
                );
        }

        return {
          ...variant,
          imageIndexes:
            nextIndexes,
        };
      })
    );

    setFormErrors((currentErrors) => ({
      ...currentErrors,
      variants: "",
    }));
  }

  function handleImagesChange(event) {
    const selectedFiles = Array.from(
      event.target.files || []
    );

    const errors = [];

    const validFiles =
      selectedFiles.filter((file) => {
        if (!allowedImageTypes.has(file.type)) {
          errors.push(
            `${file.name}: only JPG, PNG and WebP are allowed.`
          );

          return false;
        }

        if (file.size > MAX_IMAGE_SIZE) {
          errors.push(
            `${file.name}: image must be 8 MB or smaller.`
          );

          return false;
        }

        return true;
      });

    const combinedFiles = [
      ...images,
      ...validFiles,
    ].slice(0, MAX_IMAGES);

    if (
      images.length + validFiles.length >
      MAX_IMAGES
    ) {
      errors.push(
        `Only ${MAX_IMAGES} images can be uploaded.`
      );
    }

    setImages(combinedFiles);

    setFormErrors((currentErrors) => ({
      ...currentErrors,
      images: errors.join(" "),
    }));

    event.target.value = "";
  }

  function removeImage(imageIndex) {
    setImages((currentImages) =>
      currentImages.filter(
        (_, index) =>
          index !== imageIndex
      )
    );

    setPrimaryImageIndex(
      (currentPrimary) => {
        if (
          currentPrimary === imageIndex
        ) {
          return 0;
        }

        if (
          currentPrimary > imageIndex
        ) {
          return currentPrimary - 1;
        }

        return currentPrimary;
      }
    );

    setVariants((currentVariants) =>
      currentVariants.map(
        (variant) => ({
          ...variant,

          imageIndexes: (
            Array.isArray(
              variant.imageIndexes
            )
              ? variant.imageIndexes
              : []
          )
            .filter(
              (index) =>
                index !== imageIndex
            )
            .map((index) =>
              index > imageIndex
                ? index - 1
                : index
            ),
        })
      )
    );

    setFormErrors((currentErrors) => ({
      ...currentErrors,
      images: "",
    }));
  }

  function validateForm() {
    const errors = {};

    if (!adminKey.trim()) {
      errors.adminKey =
        "Enter the admin upload key.";
    }

    if (!productForm.name.trim()) {
      errors.name =
        "Product name is required.";
    }

    if (
      productForm.shortDescription
        .trim().length < 10
    ) {
      errors.shortDescription =
        "Short description must contain at least 10 characters.";
    }

    if (
      productForm.description.trim()
        .length < 30
    ) {
      errors.description =
        "Full description must contain at least 30 characters.";
    }

    if (
      productForm.genders.length === 0
    ) {
      errors.genders =
        "Select at least one gender.";
    }

    if (
      productForm.ageGroups.length === 0
    ) {
      errors.ageGroups =
        "Select at least one age group.";
    }

    if (
      productForm.categoryPaths.length ===
      0
    ) {
      errors.categoryPaths =
        "Select at least one category.";
    }

    if (
      !productForm.primaryCategoryPath
    ) {
      errors.primaryCategoryPath =
        "Select a primary category.";
    }

    if (images.length === 0) {
      errors.images =
        "Upload at least one real product image.";
    }

    if (variants.length === 0) {
      errors.variants =
        "Generate at least one variant.";
    }

    const invalidVariant =
      variants.find((variant) => {
        const priceText = String(
          variant.price ?? ""
        ).trim();

        const compareText = String(
          variant.compareAtPrice ?? ""
        ).trim();

        const costText = String(
          variant.costPrice ?? ""
        ).trim();

        const stockText = String(
          variant.stock ?? ""
        ).trim();

        const thresholdText = String(
          variant.lowStockThreshold ?? ""
        ).trim();

        const weightText = String(
          variant.weightGrams ?? "0"
        ).trim();

        const price = Number(priceText);

        const compareAtPrice =
          compareText
            ? Number(compareText)
            : 0;

        const costPrice =
          costText
            ? Number(costText)
            : 0;

        const stock = Number(stockText);

        const threshold =
          Number(thresholdText);

        const weight = Number(weightText);

        return (
          !variant.sku?.trim() ||
          !variant.color?.name?.trim() ||
          !variant.size?.trim() ||
          !priceText ||
          !Number.isFinite(price) ||
          price < 0 ||
          !Number.isFinite(
            compareAtPrice
          ) ||
          compareAtPrice < 0 ||
          (
            compareAtPrice > 0 &&
            compareAtPrice < price
          ) ||
          !Number.isFinite(costPrice) ||
          costPrice < 0 ||
          !stockText ||
          !Number.isInteger(stock) ||
          stock < 0 ||
          !thresholdText ||
          !Number.isInteger(threshold) ||
          threshold < 0 ||
          !Number.isFinite(weight) ||
          weight < 0
        );
      });

    if (invalidVariant) {
      errors.variants =
        "Check every variant: SKU, colour, size, prices, whole-number stock, low-stock threshold and weight must be valid. Original price must be zero or at least the selling price.";
    }

    const duplicateSku =
      variants.find(
        (variant, index) =>
          variants.some(
            (otherVariant, otherIndex) =>
              otherIndex !== index &&
              otherVariant.sku
                .trim()
                .toUpperCase() ===
                variant.sku
                  .trim()
                  .toUpperCase()
          )
      );

    if (duplicateSku) {
      errors.variants =
        `Duplicate SKU found: ${duplicateSku.sku}`;
    }

    const combinationKeys =
      new Set();

    const duplicateCombination =
      variants.find((variant) => {
        const key =
          `${slugify(
            variant.color?.name
          )}:${String(
            variant.size || ""
          )
            .trim()
            .toUpperCase()}`;

        if (
          combinationKeys.has(key)
        ) {
          return true;
        }

        combinationKeys.add(key);

        return false;
      });

    if (duplicateCombination) {
      errors.variants =
        `Duplicate variant combination: ${duplicateCombination.color.name} / ${duplicateCombination.size}`;
    }

    setFormErrors(errors);

    return (
      Object.keys(errors).length === 0
    );
  }

  function createProductPayload() {
    return {
      name: productForm.name.trim(),

      slug:
        productForm.slug.trim() ||
        slugify(productForm.name),

      brandName:
        productForm.brandName.trim(),

      collectionName:
        productForm.collectionName.trim(),

      shortDescription:
        productForm.shortDescription.trim(),

      description:
        productForm.description.trim(),

      genders: productForm.genders,
      ageGroups: productForm.ageGroups,

      categoryPaths:
        productForm.categoryPaths,

      primaryCategoryPath:
        productForm.primaryCategoryPath,

      occasions: splitCommaSeparated(
        productForm.occasions
      ),

      fabrics: splitCommaSeparated(
        productForm.fabrics
      ),

      tags: splitCommaSeparated(
        productForm.tags
      ),

      fit: productForm.fit.trim(),
      pattern: productForm.pattern.trim(),

      details: {
        neckline:
          productForm.neckline.trim(),

        sleeveLength:
          productForm.sleeveLength.trim(),

        closure:
          productForm.closure.trim(),

        countryOfOrigin:
          productForm.countryOfOrigin.trim(),
      },

      careInstructions: splitLines(
        productForm.careInstructions
      ),

      status: productForm.status,

      isFeatured:
        productForm.isFeatured,

      isNewArrival:
        productForm.isNewArrival,

      isBestSeller:
        productForm.isBestSeller,

      isLimitedEdition:
        productForm.isLimitedEdition,

      imageAlt:
        productForm.imageAlt.trim() ||
        productForm.name.trim(),

      mediaImageIndexes:
        images.map(
          (_, index) => index
        ),

      primaryImageIndex,

      seo: {
        title:
          productForm.seoTitle.trim(),

        description:
          productForm.seoDescription.trim(),

        keywords: splitCommaSeparated(
          productForm.seoKeywords
        ),
      },
    };
  }

  function createVariantPayload() {
    return variants.map((variant) => ({
      sku: variant.sku
        .trim()
        .toUpperCase(),

      color: {
        name:
          variant.color.name.trim(),

        slug:
          slugify(
            variant.color.name
          ),

        hex:
          (
            variant.color.hex ||
            "#d6d3d1"
          ).toUpperCase(),
      },

      size: variant.size
        .trim()
        .toUpperCase(),

      price:
        Number(variant.price),

      compareAtPrice:
        Number(
          variant.compareAtPrice
        ) || 0,

      costPrice:
        Number(
          variant.costPrice
        ) || 0,

      stock:
        Number.parseInt(
          variant.stock,
          10
        ),

      lowStockThreshold:
        Number.parseInt(
          variant.lowStockThreshold,
          10
        ) || 0,

      barcode:
        String(
          variant.barcode || ""
        ).trim(),

      weightGrams:
        Number(
          variant.weightGrams
        ) || 0,

      imageIndexes:
        Array.isArray(
          variant.imageIndexes
        )
          ? variant.imageIndexes
          : [],

      imageAlt:
        String(
          variant.imageAlt || ""
        ).trim() ||
        `${productForm.name.trim()} - ${variant.color.name.trim()} - ${variant.size.trim()}`,

      active:
        Boolean(
          variant.active
        ),
    }));
  }

  async function handleSubmit(event) {
    event.preventDefault();

    if (submitStatus.loading) {
      return;
    }

    if (!validateForm()) {
      window.scrollTo({
        top: 0,
        behavior: "smooth",
      });

      return;
    }

    setSubmitStatus({
      loading: true,
      error: "",
      success: null,
    });

    try {
      console.log(
        "Submitting product images:",
        images.map((image) => ({
          isFile: image instanceof File,
          name: image.name,
          type: image.type,
          sizeMB: Number(
            (
              image.size /
              (1024 * 1024)
            ).toFixed(2)
          ),
        }))
      );

      const result =
        await createAdminProduct({
          adminKey: adminKey.trim(),

          product:
            createProductPayload(),

          variants:
            createVariantPayload(),

          images,
        });

      setSubmitStatus({
        loading: false,
        error: "",
        success: result,
      });

      window.scrollTo({
        top: 0,
        behavior: "smooth",
      });
    } catch (error) {
      console.error(
        "Product upload failed:",
        error.response?.data || error
      );

      setSubmitStatus({
        loading: false,

        error:
          error.response?.data?.message ||
          error.message ||
          "The product could not be uploaded.",

        success: null,
      });

      window.scrollTo({
        top: 0,
        behavior: "smooth",
      });
    }
  }

  function resetForm() {
    setProductForm(initialProductForm);
    setColors([createInitialColor()]);
    setSizesInput("");
    setVariantDefaults(
      initialVariantDefaults
    );
    setVariants([]);
    setImages([]);
    setPrimaryImageIndex(0);
    setFormErrors({});

    setSubmitStatus({
      loading: false,
      error: "",
      success: null,
    });

    if (imageInputRef.current) {
      imageInputRef.current.value = "";
    }

    window.scrollTo({
      top: 0,
      behavior: "smooth",
    });
  }

  return (
    <main className="min-h-screen bg-stone-100 px-4 py-10 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-7xl">
        <header className="border border-neutral-200 bg-white p-6 sm:p-8">
          <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
            <div>
              <p className="text-xs font-semibold tracking-[0.3em] text-amber-700">
                ÉLÉGANCE ADMIN
              </p>

              <h1 className="mt-4 font-serif text-4xl text-neutral-950 sm:text-5xl">
                Upload a real product
              </h1>

              <p className="mt-4 max-w-3xl leading-7 text-neutral-600">
                Add authentic product images,
                categories, colours, sizes,
                prices, SKUs and inventory.
              </p>
            </div>

            <div className="flex items-center gap-2 border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800">
              <ShieldCheck size={18} />
              Protected backend upload
            </div>
          </div>
        </header>

        {submitStatus.error && (
          <div className="mt-6 flex items-start gap-3 border border-red-200 bg-red-50 p-5 text-red-800">
            <AlertCircle
              size={21}
              className="mt-0.5 shrink-0"
            />

            <div>
              <p className="font-semibold">
                Product upload failed
              </p>

              <p className="mt-1 text-sm">
                {submitStatus.error}
              </p>
            </div>
          </div>
        )}

        {submitStatus.success && (
          <div className="mt-6 border border-emerald-200 bg-emerald-50 p-6">
            <div className="flex items-start gap-3 text-emerald-800">
              <Check
                size={23}
                className="mt-0.5 shrink-0"
              />

              <div>
                <p className="font-semibold">
                  Product uploaded successfully
                </p>

                <p className="mt-2 text-sm">
                  {
                    submitStatus.success
                      .product.name
                  }{" "}
                  now has stable MongoDB product
                  and variant IDs.
                </p>
              </div>
            </div>

            <div className="mt-5 flex flex-wrap gap-3">
              <Link
                to={`/products/${submitStatus.success.product.slug}`}
                className="bg-neutral-950 px-5 py-3 text-sm font-semibold text-white"
              >
                View product
              </Link>

              <button
                type="button"
                onClick={resetForm}
                className="border border-neutral-300 bg-white px-5 py-3 text-sm font-semibold"
              >
                Upload another product
              </button>
            </div>
          </div>
        )}

        <form
          onSubmit={handleSubmit}
          className="mt-8 space-y-8"
        >
          <section className="border border-neutral-200 bg-white p-6 sm:p-8">
            <div className="flex items-center gap-3">
              <ShieldCheck className="text-amber-700" />

              <div>
                <p className="text-xs tracking-[0.2em] text-neutral-400">
                  SECURITY
                </p>

                <h2 className="mt-1 font-serif text-2xl">
                  Admin upload key
                </h2>
              </div>
            </div>

            <label className="mt-6 block">
              <span className="text-sm font-semibold">
                Current server admin key
              </span>

              <input
                type="password"
                value={adminKey}
                onChange={(event) => {
                  setAdminKey(
                    event.target.value
                  );

                  setFormErrors(
                    (currentErrors) => ({
                      ...currentErrors,
                      adminKey: "",
                    })
                  );
                }}
                autoComplete="off"
                placeholder="Paste ADMIN_UPLOAD_KEY"
                className="mt-2 h-12 w-full border border-neutral-300 px-4 text-sm outline-none focus:border-neutral-950"
              />

              <FieldError
                message={formErrors.adminKey}
              />

              <p className="mt-2 text-xs text-neutral-500">
                The key remains only in this
                page’s memory and is sent through
                the protected request header.
              </p>
            </label>
          </section>

          <section className="border border-neutral-200 bg-white p-6 sm:p-8">
            <div className="flex items-center gap-3">
              <PackagePlus className="text-amber-700" />

              <div>
                <p className="text-xs tracking-[0.2em] text-neutral-400">
                  STEP 1
                </p>

                <h2 className="mt-1 font-serif text-2xl">
                  Product identity
                </h2>
              </div>
            </div>

            <div className="mt-7 grid gap-6 sm:grid-cols-2">
              <label className="sm:col-span-2">
                <span className="text-sm font-semibold">
                  Product name
                </span>

                <input
                  name="name"
                  value={productForm.name}
                  onChange={handleProductInput}
                  placeholder="Royal Embroidered Sherwani"
                  className="mt-2 h-12 w-full border border-neutral-300 px-4 text-sm outline-none focus:border-neutral-950"
                />

                <FieldError
                  message={formErrors.name}
                />
              </label>

              <label>
                <span className="text-sm font-semibold">
                  Custom slug
                </span>

                <input
                  name="slug"
                  value={productForm.slug}
                  onChange={handleProductInput}
                  placeholder={slugify(
                    productForm.name
                  )}
                  className="mt-2 h-12 w-full border border-neutral-300 px-4 text-sm outline-none focus:border-neutral-950"
                />

                <p className="mt-2 text-xs text-neutral-500">
                  Leave blank to generate it
                  automatically.
                </p>
              </label>

              <label>
                <span className="text-sm font-semibold">
                  Brand
                </span>

                <input
                  name="brandName"
                  value={
                    productForm.brandName
                  }
                  onChange={handleProductInput}
                  className="mt-2 h-12 w-full border border-neutral-300 px-4 text-sm outline-none focus:border-neutral-950"
                />
              </label>

              <label>
                <span className="text-sm font-semibold">
                  Collection
                </span>

                <input
                  name="collectionName"
                  value={
                    productForm.collectionName
                  }
                  onChange={handleProductInput}
                  placeholder="Royal Heritage"
                  className="mt-2 h-12 w-full border border-neutral-300 px-4 text-sm outline-none focus:border-neutral-950"
                />
              </label>

              <label>
                <span className="text-sm font-semibold">
                  Publishing status
                </span>

                <select
                  name="status"
                  value={productForm.status}
                  onChange={handleProductInput}
                  className="mt-2 h-12 w-full border border-neutral-300 bg-white px-4 text-sm outline-none focus:border-neutral-950"
                >
                  <option value="draft">
                    Save as draft
                  </option>

                  <option value="published">
                    Publish immediately
                  </option>
                </select>
              </label>

              <label className="sm:col-span-2">
                <span className="text-sm font-semibold">
                  Short description
                </span>

                <textarea
                  name="shortDescription"
                  value={
                    productForm.shortDescription
                  }
                  onChange={handleProductInput}
                  rows={3}
                  placeholder="A concise luxury product summary."
                  className="mt-2 w-full border border-neutral-300 p-4 text-sm outline-none focus:border-neutral-950"
                />

                <FieldError
                  message={
                    formErrors.shortDescription
                  }
                />
              </label>

              <label className="sm:col-span-2">
                <span className="text-sm font-semibold">
                  Full product description
                </span>

                <textarea
                  name="description"
                  value={
                    productForm.description
                  }
                  onChange={handleProductInput}
                  rows={6}
                  placeholder="Describe craftsmanship, fabric, design, comfort and occasion."
                  className="mt-2 w-full border border-neutral-300 p-4 text-sm outline-none focus:border-neutral-950"
                />

                <FieldError
                  message={
                    formErrors.description
                  }
                />
              </label>
            </div>
          </section>

          <section className="border border-neutral-200 bg-white p-6 sm:p-8">
            <p className="text-xs tracking-[0.2em] text-neutral-400">
              STEP 2
            </p>

            <h2 className="mt-2 font-serif text-2xl">
              Audience and categories
            </h2>

            <div className="mt-7 grid gap-8 lg:grid-cols-2">
              <div>
                <h3 className="text-sm font-semibold">
                  Gender
                </h3>

                <div className="mt-4 grid grid-cols-2 gap-3">
                  {genderOptions.map(
                    (option) => {
                      const selected =
                        productForm.genders.includes(
                          option.value
                        );

                      return (
                        <button
                          key={option.value}
                          type="button"
                          onClick={() =>
                            toggleArrayValue(
                              "genders",
                              option.value
                            )
                          }
                          className={`flex items-center justify-between border px-4 py-3 text-sm ${
                            selected
                              ? "border-neutral-950 bg-neutral-950 text-white"
                              : "border-neutral-300 bg-white"
                          }`}
                        >
                          {option.label}

                          {selected && (
                            <Check size={16} />
                          )}
                        </button>
                      );
                    }
                  )}
                </div>

                <FieldError
                  message={
                    formErrors.genders
                  }
                />
              </div>

              <div>
                <h3 className="text-sm font-semibold">
                  Age group
                </h3>

                <div className="mt-4 grid grid-cols-2 gap-3">
                  {ageGroupOptions.map(
                    (option) => {
                      const selected =
                        productForm.ageGroups.includes(
                          option.value
                        );

                      return (
                        <button
                          key={option.value}
                          type="button"
                          onClick={() =>
                            toggleArrayValue(
                              "ageGroups",
                              option.value
                            )
                          }
                          className={`flex items-center justify-between border px-4 py-3 text-sm ${
                            selected
                              ? "border-neutral-950 bg-neutral-950 text-white"
                              : "border-neutral-300 bg-white"
                          }`}
                        >
                          {option.label}

                          {selected && (
                            <Check size={16} />
                          )}
                        </button>
                      );
                    }
                  )}
                </div>

                <FieldError
                  message={
                    formErrors.ageGroups
                  }
                />
              </div>
            </div>

            <div className="mt-9">
              <h3 className="text-sm font-semibold">
                Product categories
              </h3>

              <p className="mt-2 text-xs text-neutral-500">
                Select all relevant categories,
                then choose one primary
                category.
              </p>

              {categoriesStatus.loading && (
                <div className="mt-5 flex items-center gap-3 text-sm text-neutral-500">
                  <LoaderCircle
                    size={17}
                    className="animate-spin"
                  />
                  Loading categories...
                </div>
              )}

              {categoriesStatus.error && (
                <div className="mt-5 border border-red-200 bg-red-50 p-4 text-sm text-red-800">
                  {categoriesStatus.error}
                </div>
              )}

              {!categoriesStatus.loading &&
                !categoriesStatus.error && (
                  <div className="mt-5 max-h-96 overflow-y-auto border border-neutral-200">
                    {flatCategories.map(
                      (category) => {
                        const selected =
                          productForm.categoryPaths.includes(
                            category.path
                          );

                        return (
                          <label
                            key={category._id}
                            className="flex cursor-pointer items-center gap-3 border-b border-neutral-100 px-4 py-3 last:border-b-0 hover:bg-stone-50"
                            style={{
                              paddingLeft: `${
                                16 +
                                category.depth *
                                  22
                              }px`,
                            }}
                          >
                            <input
                              type="checkbox"
                              checked={selected}
                              onChange={() =>
                                toggleCategory(
                                  category.path
                                )
                              }
                              className="h-4 w-4"
                            />

                            <span
                              className={
                                selected
                                  ? "text-sm font-semibold"
                                  : "text-sm text-neutral-700"
                              }
                            >
                              {category.name}
                            </span>

                            <span className="ml-auto text-[10px] uppercase tracking-wider text-neutral-400">
                              {category.rootName}
                            </span>
                          </label>
                        );
                      }
                    )}
                  </div>
                )}

              <FieldError
                message={
                  formErrors.categoryPaths
                }
              />

              <label className="mt-6 block">
                <span className="text-sm font-semibold">
                  Primary category
                </span>

                <div className="relative mt-2">
                  <select
                    name="primaryCategoryPath"
                    value={
                      productForm.primaryCategoryPath
                    }
                    onChange={
                      handleProductInput
                    }
                    className="h-12 w-full appearance-none border border-neutral-300 bg-white px-4 pr-10 text-sm outline-none focus:border-neutral-950"
                  >
                    <option value="">
                      Select primary category
                    </option>

                    {selectedCategories.map(
                      (category) => (
                        <option
                          key={category._id}
                          value={category.path}
                        >
                          {category.name}
                        </option>
                      )
                    )}
                  </select>

                  <ChevronDown
                    size={17}
                    className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2"
                  />
                </div>

                <FieldError
                  message={
                    formErrors.primaryCategoryPath
                  }
                />
              </label>
            </div>
          </section>

          <section className="border border-neutral-200 bg-white p-6 sm:p-8">
            <div className="flex items-center gap-3">
              <ImagePlus className="text-amber-700" />

              <div>
                <p className="text-xs tracking-[0.2em] text-neutral-400">
                  STEP 3
                </p>

                <h2 className="mt-1 font-serif text-2xl">
                  Real product images
                </h2>
              </div>
            </div>

            <label className="mt-7 flex cursor-pointer flex-col items-center justify-center border-2 border-dashed border-neutral-300 bg-stone-50 px-6 py-12 text-center transition hover:border-amber-700">
              <CloudUpload
                size={38}
                className="text-amber-700"
              />

              <span className="mt-4 font-semibold">
                Select product images
              </span>

              <span className="mt-2 text-xs text-neutral-500">
                JPG, PNG or WebP · Maximum 8
                images · 8 MB each
              </span>

              <input
                ref={imageInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                multiple
                onChange={handleImagesChange}
                className="sr-only"
              />
            </label>

            <FieldError
              message={formErrors.images}
            />

            {imagePreviews.length > 0 && (
              <div className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
                {imagePreviews.map(
                  (preview, index) => (
                    <div
                      key={`${preview.file.name}-${index}`}
                      className="relative aspect-[3/4] overflow-hidden border border-neutral-200 bg-neutral-100"
                    >
                      <img
                        src={preview.url}
                        alt={
                          preview.file.name
                        }
                        className="h-full w-full object-cover"
                      />

                      {index ===
                        primaryImageIndex && (
                        <span className="absolute left-2 top-2 bg-neutral-950 px-2 py-1 text-[9px] font-semibold text-white">
                          PRIMARY
                        </span>
                      )}

                      {index !==
                        primaryImageIndex && (
                        <button
                          type="button"
                          onClick={() =>
                            setPrimaryImageIndex(
                              index
                            )
                          }
                          className="absolute bottom-2 left-2 bg-white px-2 py-1 text-[10px] font-semibold shadow"
                        >
                          Set primary
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() =>
                          removeImage(index)
                        }
                        className="absolute right-2 top-2 flex h-8 w-8 items-center justify-center rounded-full bg-white text-red-700 shadow"
                        aria-label="Remove image"
                      >
                        <X size={16} />
                      </button>
                    </div>
                  )
                )}
              </div>
            )}

            <label className="mt-6 block">
              <span className="text-sm font-semibold">
                Image alternative text
              </span>

              <input
                name="imageAlt"
                value={productForm.imageAlt}
                onChange={handleProductInput}
                placeholder="Luxury embroidered sherwani front view"
                className="mt-2 h-12 w-full border border-neutral-300 px-4 text-sm outline-none focus:border-neutral-950"
              />
            </label>
          </section>

          <section className="border border-neutral-200 bg-white p-6 sm:p-8">
            <p className="text-xs tracking-[0.2em] text-neutral-400">
              STEP 4
            </p>

            <h2 className="mt-2 font-serif text-2xl">
              Colours, sizes and variants
            </h2>

            <div className="mt-7">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold">
                  Product colours
                </h3>

                <button
                  type="button"
                  onClick={addColor}
                  className="flex items-center gap-2 text-sm font-semibold text-amber-700"
                >
                  <Plus size={16} />
                  Add colour
                </button>
              </div>

              <div className="mt-4 space-y-3">
                {colors.map((color) => (
                  <div
                    key={color.id}
                    className="grid gap-3 border border-neutral-200 p-4 sm:grid-cols-[1fr_130px_42px]"
                  >
                    <input
                      value={color.name}
                      onChange={(event) =>
                        updateColor(
                          color.id,
                          "name",
                          event.target.value
                        )
                      }
                      placeholder="Colour name"
                      className="h-11 border border-neutral-300 px-3 text-sm outline-none focus:border-neutral-950"
                    />

                    <div className="flex h-11 items-center gap-3 border border-neutral-300 px-3">
                      <input
                        type="color"
                        value={color.hex}
                        onChange={(event) =>
                          updateColor(
                            color.id,
                            "hex",
                            event.target.value
                          )
                        }
                        className="h-7 w-8 cursor-pointer border-0 bg-transparent"
                      />

                      <span className="text-xs uppercase text-neutral-500">
                        {color.hex}
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() =>
                        removeColor(color.id)
                      }
                      disabled={
                        colors.length === 1
                      }
                      className="flex h-11 items-center justify-center border border-neutral-300 text-red-700 disabled:cursor-not-allowed disabled:text-neutral-300"
                      aria-label="Remove colour"
                    >
                      <Trash2 size={17} />
                    </button>
                  </div>
                ))}
              </div>

              <FieldError
                message={formErrors.colors}
              />
            </div>

            <label className="mt-7 block">
              <span className="text-sm font-semibold">
                Sizes
              </span>

              <input
                value={sizesInput}
                onChange={(event) => {
                  setSizesInput(
                    event.target.value
                  );

                  setFormErrors(
                    (currentErrors) => ({
                      ...currentErrors,
                      sizes: "",
                    })
                  );
                }}
                placeholder="S, M, L, XL or 2Y, 4Y, 6Y"
                className="mt-2 h-12 w-full border border-neutral-300 px-4 text-sm outline-none focus:border-neutral-950"
              />

              <p className="mt-2 text-xs text-neutral-500">
                Separate sizes with commas.
              </p>

              <FieldError
                message={formErrors.sizes}
              />
            </label>

            <div className="mt-7">
              <h3 className="text-sm font-semibold">
                Default variant values
              </h3>

              <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-6">
                {[
                  {
                    key: "price",
                    label: "Selling price",
                  },
                  {
                    key: "compareAtPrice",
                    label: "Original price",
                  },
                  {
                    key: "costPrice",
                    label: "Cost price",
                  },
                  {
                    key: "stock",
                    label: "Stock",
                  },
                  {
                    key: "lowStockThreshold",
                    label: "Low-stock alert",
                  },
                  {
                    key: "weightGrams",
                    label: "Weight (g)",
                  },
                ].map((field) => (
                  <label key={field.key}>
                    <span className="text-xs font-semibold text-neutral-600">
                      {field.label}
                    </span>

                    <input
                      type="number"
                      min="0"
                      value={
                        variantDefaults[
                          field.key
                        ]
                      }
                      onChange={(event) =>
                        setVariantDefaults(
                          (current) => ({
                            ...current,
                            [field.key]:
                              event.target
                                .value,
                          })
                        )
                      }
                      className="mt-2 h-11 w-full border border-neutral-300 px-3 text-sm outline-none focus:border-neutral-950"
                    />
                  </label>
                ))}
              </div>
            </div>

            <button
              type="button"
              onClick={generateVariants}
              className="mt-7 flex items-center gap-2 bg-amber-700 px-6 py-4 text-sm font-semibold text-white transition hover:bg-amber-800"
            >
              <CirclePlus size={18} />
              Generate colour and size variants
            </button>

            <FieldError
              message={formErrors.variants}
            />

            {variants.length > 0 && (
              <div className="mt-8 overflow-x-auto border border-neutral-200">
                <table className="min-w-[1500px] w-full text-left text-sm">
                  <thead className="bg-neutral-950 text-white">
                    <tr>
                      <th className="px-4 py-4">
                        SKU
                      </th>

                      <th className="px-4 py-4">
                        Colour
                      </th>

                      <th className="px-4 py-4">
                        Size
                      </th>

                      <th className="px-4 py-4">
                        Price
                      </th>

                      <th className="px-4 py-4">
                        Original
                      </th>

                      <th className="px-4 py-4">
                        Cost
                      </th>

                      <th className="px-4 py-4">
                        Stock
                      </th>

                      <th className="px-4 py-4">
                        Alert
                      </th>

                      <th className="px-4 py-4">
                        Weight (g)
                      </th>

                      <th className="px-4 py-4">
                        Barcode
                      </th>

                      <th className="px-4 py-4">
                        Images
                      </th>

                      <th className="px-4 py-4">
                        Active
                      </th>

                      <th className="px-4 py-4">
                        Remove
                      </th>
                    </tr>
                  </thead>

                  <tbody>
                    {variants.map(
                      (variant) => (
                        <tr
                          key={variant._key}
                          className="border-b border-neutral-200 last:border-b-0"
                        >
                          <td className="p-3">
                            <input
                              value={
                                variant.sku
                              }
                              onChange={(
                                event
                              ) =>
                                updateVariant(
                                  variant._key,
                                  "sku",
                                  event.target
                                    .value
                                )
                              }
                              className="h-10 w-56 border border-neutral-300 px-3 text-xs uppercase"
                            />
                          </td>

                          <td className="p-3">
                            <div className="flex items-center gap-2">
                              <input
                                type="color"
                                value={
                                  variant.color
                                    .hex
                                }
                                onChange={(
                                  event
                                ) =>
                                  updateVariant(
                                    variant._key,
                                    "colorHex",
                                    event.target
                                      .value
                                  )
                                }
                                className="h-9 w-9"
                              />

                              <input
                                value={
                                  variant.color
                                    .name
                                }
                                onChange={(
                                  event
                                ) =>
                                  updateVariant(
                                    variant._key,
                                    "colorName",
                                    event.target
                                      .value
                                  )
                                }
                                className="h-10 w-32 border border-neutral-300 px-3"
                              />
                            </div>
                          </td>

                          <td className="p-3">
                            <input
                              value={
                                variant.size
                              }
                              onChange={(
                                event
                              ) =>
                                updateVariant(
                                  variant._key,
                                  "size",
                                  event.target
                                    .value
                                )
                              }
                              className="h-10 w-20 border border-neutral-300 px-3 uppercase"
                            />
                          </td>

                          {[
                            "price",
                            "compareAtPrice",
                            "costPrice",
                            "stock",
                            "lowStockThreshold",
                            "weightGrams",
                          ].map((field) => (
                            <td
                              key={field}
                              className="p-3"
                            >
                              <input
                                type="number"
                                min="0"
                                value={
                                  variant[
                                    field
                                  ] ?? ""
                                }
                                onChange={(
                                  event
                                ) =>
                                  updateVariant(
                                    variant._key,
                                    field,
                                    event.target
                                      .value
                                  )
                                }
                                className="h-10 w-24 border border-neutral-300 px-3"
                              />
                            </td>
                          ))}

                          <td className="p-3">
                            <input
                              value={
                                variant.barcode ||
                                ""
                              }
                              onChange={(
                                event
                              ) =>
                                updateVariant(
                                  variant._key,
                                  "barcode",
                                  event.target
                                    .value
                                )
                              }
                              placeholder="Optional"
                              className="h-10 w-36 border border-neutral-300 px-3 text-xs"
                            />
                          </td>

                          <td className="p-3">
                            <span className="inline-flex min-w-16 items-center justify-center border border-neutral-200 bg-stone-50 px-3 py-2 text-xs font-semibold text-neutral-700">
                              {
                                (
                                  variant.imageIndexes ||
                                  []
                                ).length
                              }{" "}
                              selected
                            </span>
                          </td>

                          <td className="p-3">
                            <input
                              type="checkbox"
                              checked={
                                variant.active
                              }
                              onChange={(
                                event
                              ) =>
                                updateVariant(
                                  variant._key,
                                  "active",
                                  event.target
                                    .checked
                                )
                              }
                              className="h-5 w-5"
                            />
                          </td>

                          <td className="p-3">
                            <button
                              type="button"
                              onClick={() =>
                                removeVariant(
                                  variant._key
                                )
                              }
                              className="flex h-9 w-9 items-center justify-center text-red-700"
                              aria-label="Remove variant"
                            >
                              <Trash2
                                size={17}
                              />
                            </button>
                          </td>
                        </tr>
                      )
                    )}
                  </tbody>
                </table>
              </div>
            )}

            {variants.length > 0 &&
              imagePreviews.length > 0 && (
                <div className="mt-10 border-t border-neutral-200 pt-8">
                  <div>
                    <p className="text-xs font-semibold tracking-[0.2em] text-amber-700">
                      VARIANT MEDIA
                    </p>

                    <h3 className="mt-2 font-serif text-2xl">
                      Assign images by colour
                    </h3>

                    <p className="mt-2 max-w-3xl text-sm leading-6 text-neutral-600">
                      Select the photographs that
                      belong to each colour. The
                      selected images are assigned
                      automatically to every size
                      variant of that colour.
                    </p>
                  </div>

                  <div className="mt-7 space-y-8">
                    {variantColorGroups.map(
                      (color) => (
                        <div
                          key={color.slug}
                          className="border border-neutral-200 p-5"
                        >
                          <div className="flex items-center gap-3">
                            <span
                              className="h-7 w-7 rounded-full border border-neutral-300"
                              style={{
                                backgroundColor:
                                  color.hex,
                              }}
                            />

                            <div>
                              <p className="font-semibold">
                                {
                                  color.name
                                }
                              </p>

                              <p className="text-xs text-neutral-500">
                                Applies to all
                                sizes of this
                                colour.
                              </p>
                            </div>
                          </div>

                          <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-6">
                            {imagePreviews.map(
                              (
                                preview,
                                imageIndex
                              ) => {
                                const selected =
                                  isImageSelectedForColor(
                                    color.slug,
                                    imageIndex
                                  );

                                return (
                                  <button
                                    key={`${color.slug}-${preview.file.name}-${imageIndex}`}
                                    type="button"
                                    onClick={() =>
                                      toggleImageForColor(
                                        color.slug,
                                        imageIndex
                                      )
                                    }
                                    className={`relative aspect-[3/4] overflow-hidden border-2 transition ${
                                      selected
                                        ? "border-amber-700"
                                        : "border-neutral-200"
                                    }`}
                                  >
                                    <img
                                      src={
                                        preview.url
                                      }
                                      alt={
                                        preview.file
                                          .name
                                      }
                                      className="h-full w-full object-cover"
                                    />

                                    <span
                                      className={`absolute right-2 top-2 flex h-6 w-6 items-center justify-center rounded-full ${
                                        selected
                                          ? "bg-amber-700 text-white"
                                          : "bg-white text-neutral-400"
                                      }`}
                                    >
                                      {selected ? (
                                        <Check
                                          size={
                                            14
                                          }
                                        />
                                      ) : (
                                        <Plus
                                          size={
                                            14
                                          }
                                        />
                                      )}
                                    </span>
                                  </button>
                                );
                              }
                            )}
                          </div>
                        </div>
                      )
                    )}
                  </div>
                </div>
              )}
          </section>

          <section className="border border-neutral-200 bg-white p-6 sm:p-8">
            <p className="text-xs tracking-[0.2em] text-neutral-400">
              STEP 5
            </p>

            <h2 className="mt-2 font-serif text-2xl">
              Product details and discovery
            </h2>

            <div className="mt-7 grid gap-6 sm:grid-cols-2">
              {[
                {
                  name: "occasions",
                  label: "Occasions",
                  placeholder:
                    "wedding, festive, party",
                },
                {
                  name: "fabrics",
                  label: "Fabrics",
                  placeholder:
                    "silk, velvet, cotton",
                },
                {
                  name: "tags",
                  label: "Search tags",
                  placeholder:
                    "luxury, embroidered, royal",
                },
                {
                  name: "fit",
                  label: "Fit",
                  placeholder:
                    "Regular fit",
                },
                {
                  name: "pattern",
                  label: "Pattern",
                  placeholder:
                    "Embroidered",
                },
                {
                  name: "neckline",
                  label: "Neckline",
                  placeholder:
                    "Mandarin collar",
                },
                {
                  name: "sleeveLength",
                  label: "Sleeve length",
                  placeholder:
                    "Full sleeve",
                },
                {
                  name: "closure",
                  label: "Closure",
                  placeholder:
                    "Button closure",
                },
                {
                  name: "countryOfOrigin",
                  label: "Country of origin",
                  placeholder: "India",
                },
              ].map((field) => (
                <label key={field.name}>
                  <span className="text-sm font-semibold">
                    {field.label}
                  </span>

                  <input
                    name={field.name}
                    value={
                      productForm[field.name]
                    }
                    onChange={
                      handleProductInput
                    }
                    placeholder={
                      field.placeholder
                    }
                    className="mt-2 h-12 w-full border border-neutral-300 px-4 text-sm outline-none focus:border-neutral-950"
                  />
                </label>
              ))}

              <label className="sm:col-span-2">
                <span className="text-sm font-semibold">
                  Care instructions
                </span>

                <textarea
                  name="careInstructions"
                  value={
                    productForm.careInstructions
                  }
                  onChange={handleProductInput}
                  rows={4}
                  placeholder={
                    "Dry clean only\nStore in a garment bag\nIron on low heat"
                  }
                  className="mt-2 w-full border border-neutral-300 p-4 text-sm outline-none focus:border-neutral-950"
                />

                <p className="mt-2 text-xs text-neutral-500">
                  Add one instruction per line.
                </p>
              </label>
            </div>

            <div className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {[
                {
                  name: "isFeatured",
                  label: "Featured",
                },
                {
                  name: "isNewArrival",
                  label: "New arrival",
                },
                {
                  name: "isBestSeller",
                  label: "Best seller",
                },
                {
                  name: "isLimitedEdition",
                  label: "Limited edition",
                },
              ].map((flag) => (
                <label
                  key={flag.name}
                  className="flex cursor-pointer items-center justify-between border border-neutral-200 p-4"
                >
                  <span className="text-sm font-semibold">
                    {flag.label}
                  </span>

                  <input
                    type="checkbox"
                    name={flag.name}
                    checked={
                      productForm[flag.name]
                    }
                    onChange={
                      handleProductInput
                    }
                    className="h-5 w-5"
                  />
                </label>
              ))}
            </div>
          </section>

          <section className="border border-neutral-200 bg-white p-6 sm:p-8">
            <p className="text-xs tracking-[0.2em] text-neutral-400">
              STEP 6
            </p>

            <h2 className="mt-2 font-serif text-2xl">
              Search engine information
            </h2>

            <div className="mt-7 grid gap-6">
              <label>
                <span className="text-sm font-semibold">
                  SEO title
                </span>

                <input
                  name="seoTitle"
                  value={productForm.seoTitle}
                  onChange={handleProductInput}
                  placeholder={productForm.name}
                  className="mt-2 h-12 w-full border border-neutral-300 px-4 text-sm outline-none focus:border-neutral-950"
                />
              </label>

              <label>
                <span className="text-sm font-semibold">
                  SEO description
                </span>

                <textarea
                  name="seoDescription"
                  value={
                    productForm.seoDescription
                  }
                  onChange={handleProductInput}
                  rows={3}
                  placeholder={
                    productForm.shortDescription
                  }
                  className="mt-2 w-full border border-neutral-300 p-4 text-sm outline-none focus:border-neutral-950"
                />
              </label>

              <label>
                <span className="text-sm font-semibold">
                  SEO keywords
                </span>

                <input
                  name="seoKeywords"
                  value={
                    productForm.seoKeywords
                  }
                  onChange={handleProductInput}
                  placeholder="luxury sherwani, wedding clothing, embroidered menswear"
                  className="mt-2 h-12 w-full border border-neutral-300 px-4 text-sm outline-none focus:border-neutral-950"
                />
              </label>
            </div>
          </section>

          <section className="sticky bottom-4 z-20 border border-neutral-300 bg-white/95 p-5 shadow-2xl backdrop-blur">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
              <div>
                <p className="font-semibold">
                  Ready to upload
                </p>

                <p className="mt-1 text-xs text-neutral-500">
                  {images.length} images ·{" "}
                  {variants.length} variants ·{" "}
                  {
                    productForm.categoryPaths
                      .length
                  }{" "}
                  categories
                </p>
              </div>

              <div className="flex flex-col gap-3 sm:flex-row">
                <button
                  type="button"
                  onClick={resetForm}
                  disabled={
                    submitStatus.loading
                  }
                  className="flex items-center justify-center gap-2 border border-neutral-300 px-6 py-4 text-sm font-semibold"
                >
                  <RotateCcw size={17} />
                  Reset form
                </button>

                <button
                  type="submit"
                  disabled={
                    submitStatus.loading
                  }
                  className="flex items-center justify-center gap-3 bg-neutral-950 px-8 py-4 text-sm font-semibold text-white transition hover:bg-amber-800 disabled:cursor-not-allowed disabled:bg-neutral-400"
                >
                  {submitStatus.loading ? (
                    <>
                      <LoaderCircle
                        size={18}
                        className="animate-spin"
                      />
                      Uploading product...
                    </>
                  ) : (
                    <>
                      <Save size={18} />
                      Upload real product
                    </>
                  )}
                </button>
              </div>
            </div>
          </section>
        </form>
      </div>
    </main>
  );
}

export default AdminProductUpload;