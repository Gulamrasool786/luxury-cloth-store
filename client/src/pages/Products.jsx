import {
  ArrowLeft,
  ArrowRight,
  CircleAlert,
  Search,
  SlidersHorizontal,
  X,
} from "lucide-react";

import {
  useEffect,
  useMemo,
  useState,
  useRef,
} from "react";

import {
  useSearchParams,
} from "react-router-dom";

import ProductFilters from "../components/product/ProductFilters";
import ProductCard from "../components/product/ProductCard";
import ProductCardSkeleton from "../components/product/ProductCardSkeleton";

import {
  getCategoryTree,
} from "../services/categoryService.js";

import {
  getProductFilterOptions,
  getProducts,
} from "../services/productService.js";

const PRODUCTS_PER_PAGE = 8;
const SEARCH_DEBOUNCE_MS = 350;

/*
 * -------------------------------------------------------
 * TEXT HELPERS
 * -------------------------------------------------------
 */

function capitalize(value = "") {
  return value
    ? value.charAt(0).toUpperCase() +
        value.slice(1)
    : "";
}

function humanize(value = "") {
  return String(value)
    .replaceAll("-", " ")
    .replaceAll("_", " ")
    .replace(/\b\w/g, (letter) =>
      letter.toUpperCase()
    );
}

/*
 * -------------------------------------------------------
 * CSV URL PARAMETER
 *
 * Example:
 * ?size=M,L,XL
 *
 * becomes:
 * ["M", "L", "XL"]
 * -------------------------------------------------------
 */

function parseCsvParam(
  value,
  {
    uppercase = false,
  } = {}
) {
  if (!value) {
    return [];
  }

  return [
    ...new Set(
      String(value)
        .split(",")
        .map((item) =>
          item.trim()
        )
        .filter(Boolean)
        .map((item) =>
          uppercase
            ? item.toUpperCase()
            : item.toLowerCase()
        )
    ),
  ];
}

/*
 * -------------------------------------------------------
 * CATEGORY LABEL
 * -------------------------------------------------------
 */

function getCategoryLabel(
  categories,
  requestedPath
) {
  if (!requestedPath) {
    return "";
  }

  for (const category of categories) {
    if (
      category.path ===
      requestedPath
    ) {
      return category.name;
    }

    const childResult =
      getCategoryLabel(
        category.children || [],
        requestedPath
      );

    if (childResult) {
      return childResult;
    }
  }

  return requestedPath
    .split("/")
    .filter(Boolean)
    .at(-1)
    ?.replaceAll("-", " ");
}

/*
 * -------------------------------------------------------
 * DYNAMIC FILTER LABEL
 *
 * Converts:
 * royal-heritage
 *
 * into:
 * Royal Heritage
 *
 * or uses API name when available.
 * -------------------------------------------------------
 */

function findOptionLabel(
  options,
  value
) {
  if (!value) {
    return "";
  }

  const normalizedValue =
    String(value).toLowerCase();

  const option =
    Array.isArray(options)
      ? options.find(
          (item) =>
            String(
              item?.slug ||
                item?.value ||
                ""
            ).toLowerCase() ===
            normalizedValue
        )
      : null;

  return (
    option?.name ||
    option?.label ||
    humanize(value)
  );
}

/*
 * =======================================================
 * PRODUCTS PAGE
 * =======================================================
 */

function Products({
  fixedGender = "",
  title = "",
}) {
  const [
    searchParams,
    setSearchParams,
  ] = useSearchParams();

  /*
   * -----------------------------------------------------
   * PRODUCT STATE
   * -----------------------------------------------------
   */

  const [
    products,
    setProducts,
  ] = useState([]);
  const hasLoadedProductsRef =
  useRef(false);

  const [
    pagination,
    setPagination,
  ] = useState({
    page: 1,
    limit: PRODUCTS_PER_PAGE,
    totalProducts: 0,
    totalPages: 0,
    hasNextPage: false,
    hasPreviousPage: false,
  });

  /*
   * -----------------------------------------------------
   * FILTER DATA
   * -----------------------------------------------------
   */

  const [
    categoryTree,
    setCategoryTree,
  ] = useState([]);

  const [
    filterOptions,
    setFilterOptions,
  ] = useState({
    sizes: [],
    colors: [],
    fabrics: [],
    occasions: [],
    brands: [],
    collections: [],
  });

  /*
   * -----------------------------------------------------
   * REQUEST STATUS
   * -----------------------------------------------------
   */

  const [
    status,
    setStatus,
  ] = useState({
    loading: true,
    refreshing: false,
    error: "",
  });

  /*
   * -----------------------------------------------------
   * FORM INPUT STATE
   * -----------------------------------------------------
   */

  const [
    searchInput,
    setSearchInput,
  ] = useState(
    searchParams.get("search") || ""
  );

  const [
    minPriceInput,
    setMinPriceInput,
  ] = useState(
    searchParams.get("minPrice") ||
      ""
  );

  const [
    maxPriceInput,
    setMaxPriceInput,
  ] = useState(
    searchParams.get("maxPrice") ||
      ""
  );

  /*
   * -----------------------------------------------------
   * MOBILE FILTER DRAWER
   * -----------------------------------------------------
   */

  const [
    isMobileFiltersOpen,
    setIsMobileFiltersOpen,
  ] = useState(false);

  /*
   * -----------------------------------------------------
   * RETRY
   * -----------------------------------------------------
   */

  const [
    retryCount,
    setRetryCount,
  ] = useState(0);

  /*
   * =====================================================
   * URL FILTER VALUES
   * =====================================================
   */

  const selectedGender =
    fixedGender ||
    searchParams.get("gender") ||
    "";

  const selectedAgeGroup =
    searchParams.get("ageGroup") ||
    "";

  const selectedCategory =
    searchParams.get("category") ||
    "";

  const selectedSort =
    searchParams.get("sort") ||
    "newest";

  const searchTerm =
    searchParams.get("search") ||
    "";
  const isSearchDebouncing = 
    searchInput.trim() !==
    searchTerm;  

  const minPriceParam =
    searchParams.get("minPrice") ||
    "";

  const maxPriceParam =
    searchParams.get("maxPrice") ||
    "";

  /*
   * Advanced filters
   */

  const sizeParam =
    searchParams.get("size") ||
    "";

  const colorParam =
    searchParams.get("color") ||
    "";

  const fabricParam =
    searchParams.get("fabric") ||
    "";

  const brandParam =
    searchParams.get("brand") ||
    "";

  const collectionParam =
    searchParams.get(
      "collection"
    ) || "";

  const occasionParam =
    searchParams.get("occasion") ||
    "";

  /*
   * Boolean filters
   */

  const availableOnly =
    searchParams.get("available") ===
    "true";

  const newArrivalOnly =
    searchParams.get("newArrival") ===
    "true";

  const bestSellerOnly =
    searchParams.get("bestSeller") ===
    "true";

  const limitedEditionOnly =
    searchParams.get(
      "limitedEdition"
    ) === "true";

  /*
   * -----------------------------------------------------
   * PARSED MULTI-SELECT VALUES
   * -----------------------------------------------------
   */

  const selectedSizes = useMemo(
    () =>
      parseCsvParam(
        sizeParam,
        {
          uppercase: true,
        }
      ),
    [sizeParam]
  );

  const selectedColors = useMemo(
    () =>
      parseCsvParam(
        colorParam
      ),
    [colorParam]
  );

  const selectedFabrics = useMemo(
    () =>
      parseCsvParam(
        fabricParam
      ),
    [fabricParam]
  );

  const selectedBrands = useMemo(
    () =>
      parseCsvParam(
        brandParam
      ),
    [brandParam]
  );

  const selectedCollections =
    useMemo(
      () =>
        parseCsvParam(
          collectionParam
        ),
      [collectionParam]
    );

  const selectedOccasions =
    useMemo(
      () =>
        parseCsvParam(
          occasionParam
        ),
      [occasionParam]
    );

  /*
   * -----------------------------------------------------
   * CURRENT PAGE
   * -----------------------------------------------------
   */

  const currentPage =
    Math.max(
      Number.parseInt(
        searchParams.get("page"),
        10
      ) || 1,
      1
    );

  /*
   * =====================================================
   * SYNC INPUTS WITH URL
   * =====================================================
   */

  useEffect(() => {
    setSearchInput(
      searchTerm
    );

    setMinPriceInput(
      minPriceParam
    );

    setMaxPriceInput(
      maxPriceParam
    );
  }, [
    searchTerm,
    minPriceParam,
    maxPriceParam,
  ]);
  /*
 * =====================================================
 * DEBOUNCED LIVE SEARCH
 * =====================================================
 */

useEffect(() => {
  const normalizedSearch =
    searchInput.trim();

  /*
   * URL already contains the same
   * search value.
   *
   * Do nothing.
   */
  if (
    normalizedSearch ===
    searchTerm
  ) {
    return undefined;
  }

  const timeoutId =
    window.setTimeout(
      () => {
        setSearchParams(
          (
            previousParams
          ) => {
            const nextParams =
              new URLSearchParams(
                previousParams
              );

            /*
             * Add search when text exists.
             */
            if (
              normalizedSearch
            ) {
              nextParams.set(
                "search",
                normalizedSearch
              );
            } else {
              /*
               * User cleared search box.
               */
              nextParams.delete(
                "search"
              );
            }

            /*
             * Search changed.
             *
             * Always return to
             * product page 1.
             */
            nextParams.delete(
              "page"
            );

            return nextParams;
          }
        );
      },
      SEARCH_DEBOUNCE_MS
    );

  /*
   * If customer types another
   * character before 350ms,
   * cancel previous timer.
   */
  return () => {
    window.clearTimeout(
      timeoutId
    );
  };
}, [
  searchInput,
  searchTerm,
  setSearchParams,
]);

  /*
   * =====================================================
   * LOAD CATEGORY TREE
   * =====================================================
   */

  useEffect(() => {
    let componentActive =
      true;

    async function loadCategories() {
      try {
        const data =
          await getCategoryTree(
            "gender"
          );

        if (
          componentActive
        ) {
          setCategoryTree(
            Array.isArray(data)
              ? data
              : []
          );
        }
      } catch (error) {
        console.error(
          "Category filter loading failed:",
          error
        );
      }
    }

    loadCategories();

    return () => {
      componentActive =
        false;
    };
  }, []);

  /*
   * =====================================================
   * LOAD ADVANCED FILTER OPTIONS
   * =====================================================
   */

  useEffect(() => {
    let componentActive =
      true;

    async function loadFilterOptions() {
      try {
        const data =
          await getProductFilterOptions();

        if (
          !componentActive
        ) {
          return;
        }

        setFilterOptions({
          sizes:
            Array.isArray(
              data?.sizes
            )
              ? data.sizes
              : [],

          colors:
            Array.isArray(
              data?.colors
            )
              ? data.colors
              : [],

          fabrics:
            Array.isArray(
              data?.fabrics
            )
              ? data.fabrics
              : [],

          occasions:
            Array.isArray(
              data?.occasions
            )
              ? data.occasions
              : [],

          brands:
            Array.isArray(
              data?.brands
            )
              ? data.brands
              : [],

          collections:
            Array.isArray(
              data?.collections
            )
              ? data.collections
              : [],
        });
      } catch (error) {
        console.error(
          "Advanced filter options could not be loaded:",
          error
        );
      }
    }

    loadFilterOptions();

    return () => {
      componentActive =
        false;
    };
  }, []);

  /*
   * =====================================================
   * LOAD PRODUCTS
   * =====================================================
   */

  useEffect(() => {
    let componentActive =
      true;
      const controller =
      new AbortController();

    async function loadProducts() {
      setStatus({
        loading: 
        !hasLoadedProductsRef.current,
        refreshing:
        hasLoadedProductsRef.current,
        error: "",
      });

      try {
        const requestParams = {
          page:
            currentPage,

          limit:
            PRODUCTS_PER_PAGE,

          sort:
            selectedSort,
        };

        /*
         * Search
         */

        if (searchTerm) {
          requestParams.search =
            searchTerm;
        }

        /*
         * Basic filters
         */

        if (selectedGender) {
          requestParams.gender =
            selectedGender;
        }

        if (
          selectedAgeGroup
        ) {
          requestParams.ageGroup =
            selectedAgeGroup;
        }

        if (
          selectedCategory
        ) {
          requestParams.category =
            selectedCategory;
        }

        /*
         * Price
         */

        if (minPriceParam) {
          requestParams.minPrice =
            minPriceParam;
        }

        if (maxPriceParam) {
          requestParams.maxPrice =
            maxPriceParam;
        }

        /*
         * Availability
         */

        if (availableOnly) {
          requestParams.available =
            true;
        }

        /*
         * Variant filters
         */

        if (sizeParam) {
          requestParams.size =
            sizeParam;
        }

        if (colorParam) {
          requestParams.color =
            colorParam;
        }

        /*
         * Product filters
         */

        if (fabricParam) {
          requestParams.fabric =
            fabricParam;
        }

        if (brandParam) {
          requestParams.brand =
            brandParam;
        }

        if (
          collectionParam
        ) {
          requestParams.collection =
            collectionParam;
        }

        if (
          occasionParam
        ) {
          requestParams.occasion =
            occasionParam;
        }

        /*
         * Special flags
         */

        if (newArrivalOnly) {
          requestParams.newArrival =
            true;
        }

        if (bestSellerOnly) {
          requestParams.bestSeller =
            true;
        }

        if (
          limitedEditionOnly
        ) {
          requestParams.limitedEdition =
            true;
        }

        /*
         * API request
         */

        const response =
          await getProducts(
            requestParams,
            {
              signal:
                controller.signal,
            }
          );

        if (
          !componentActive
        ) {
          return;
        }

        setProducts(
          Array.isArray(
            response?.data
          )
            ? response.data
            : []
        );

        setPagination(
          response?.pagination ||
            {
              page:
                currentPage,

              limit:
                PRODUCTS_PER_PAGE,

              totalProducts:
                0,

              totalPages:
                0,

              hasNextPage:
                false,

              hasPreviousPage:
                false,
            }
        );

        hasLoadedProductsRef.current = true;

        setStatus({
          loading: false,
          refreshing: false,
          error: "",
        });
      } catch (error) {
        if (
          error?.code ===
            "ERR_CANCELED" ||
          error?.name ===
            "CanceledError" ||
          error?.name ===
            "AbortError"
        ) {
          return;
        }
        if(
          !componentActive
        ){
          return;
        }

        console.error(
          "Products loading failed:",
          error
        );

        if (
          !hasLoadedProductsRef.current
        ) {
          setProducts([]);
        }

        setStatus({
          loading: false,
          refreshing: false,

          error:
            error.response?.data
              ?.message ||
            error.message ||
            "Products could not be loaded.",
        });
      }
    }

    loadProducts();

    return () => {
      componentActive =
        false;

      controller.abort();
    };
  }, [
    availableOnly,
    bestSellerOnly,
    brandParam,
    collectionParam,
    colorParam,
    currentPage,
    fabricParam,
    fixedGender,
    limitedEditionOnly,
    maxPriceParam,
    minPriceParam,
    newArrivalOnly,
    occasionParam,
    retryCount,
    searchTerm,
    selectedAgeGroup,
    selectedCategory,
    selectedGender,
    selectedSort,
    sizeParam,
  ]);

  /*
   * =====================================================
   * CATEGORY DISPLAY NAME
   * =====================================================
   */

  const categoryLabel =
    useMemo(
      () =>
        getCategoryLabel(
          categoryTree,
          selectedCategory
        ),
      [
        categoryTree,
        selectedCategory,
      ]
    );

  /*
   * =====================================================
   * UPDATE URL FILTERS
   * =====================================================
   */
function updateFilters(
  changes,
  {
    resetPage = true,
  }={}
){
  setSearchParams(
    (previousParams)=>{
      const nextParams = 
      new URLSearchParams(
        previousParams
      );
      for(
        const [
          key,
          value,
        ] of Object.entries(
          changes
        )
      ){
        if(
          value === "" ||
          value === null ||
          value === undefined ||
          value === false
        ){
          nextParams.delete(
            key
          );
        }else{
          nextParams.set(
            key,
            String(value)
          );
        }
      }
      if(resetPage){
        nextParams.delete(
          "page"
        );
      }
      return nextParams
    }
  );
}

  /*
   * =====================================================
   * MULTI-SELECT FILTER TOGGLE
   * =====================================================
   */

  function toggleCsvFilter(
    key,
    value,
    {
      uppercase = false,
    } = {}
  ) {
    setSearchParams(
      (previousParams) => {
        const nextParams =
          new URLSearchParams(
            previousParams
          );

        const selectedValues =
          parseCsvParam(
            nextParams.get(key),
            {
              uppercase,
            }
          );

        const normalizedValue =
          uppercase
            ? String(value)
                .trim()
                .toUpperCase()
            : String(value)
                .trim()
                .toLowerCase();

        if (!normalizedValue) {
          return nextParams;
        }

        const isSelected =
          selectedValues.includes(
            normalizedValue
          );

        const updatedValues =
          isSelected
            ? selectedValues.filter(
                (item) =>
                  item !==
                  normalizedValue
              )
            : [
                ...selectedValues,
                normalizedValue,
              ];

        if (
          updatedValues.length > 0
        ) {
          nextParams.set(
            key,
            updatedValues.join(",")
          );
        } else {
          nextParams.delete(key);
        }

        nextParams.delete("page");

        return nextParams;
      }
    );
  }

  /*
   * =====================================================
   * GENDER
   * =====================================================
   */

  function handleGenderChange(
    value
  ) {
    updateFilters({
      gender: value,

      /*
       * Category belongs to
       * gender tree, therefore
       * reset category.
       */
      category: "",
    });
  }

  /*
   * =====================================================
   * SEARCH
   * =====================================================
   */

  function handleSearchSubmit(
    event
  ) {
    event.preventDefault();

    updateFilters({
      search:
        searchInput.trim(),
    });
  }

  /*
   * =====================================================
   * PRICE
   * =====================================================
   */

  function handleApplyPrice() {
    const minimum =
      Number(
        minPriceInput
      );

    const maximum =
      Number(
        maxPriceInput
      );

    /*
     * Automatically swap wrong
     * range:
     *
     * min 10000
     * max 2000
     *
     * becomes:
     *
     * min 2000
     * max 10000
     */
    if (
      minPriceInput &&
      maxPriceInput &&
      minimum > maximum
    ) {
      setMinPriceInput(
        maxPriceInput
      );

      setMaxPriceInput(
        minPriceInput
      );

      updateFilters({
        minPrice:
          maxPriceInput,

        maxPrice:
          minPriceInput,
      });

      return;
    }

    updateFilters({
      minPrice:
        minPriceInput,

      maxPrice:
        maxPriceInput,
    });
  }

  /*
   * =====================================================
   * CLEAR FILTERS
   * =====================================================
   */

  function clearFilters() {
    setSearchInput("");

    setMinPriceInput("");

    setMaxPriceInput("");

    setSearchParams(
      new URLSearchParams()
    );
  }

  /*
   * =====================================================
   * PAGINATION
   * =====================================================
   */

  function changePage(
    pageNumber
  ) {
    if (
      pageNumber < 1 ||
      pageNumber >
        pagination.totalPages ||
      pageNumber ===
        currentPage
    ) {
      return;
    }

    updateFilters(
      {
        page:
          pageNumber,
      },
      {
        resetPage:
          false,
      }
    );

    window.scrollTo({
      top: 0,

      behavior:
        "smooth",
    });
  }

  /*
   * =====================================================
   * PAGE HEADING
   * =====================================================
   */

  const pageHeading =
    title ||
    (
      selectedGender
        ? `${capitalize(
            selectedGender
          )} Collection`
        : "All Products"
    );

  /*
   * =====================================================
   * ACTIVE FILTER CHIPS
   * =====================================================
   */

  const activeFilters = [];

  /*
   * Gender
   */

  if (
    !fixedGender &&
    selectedGender
  ) {
    activeFilters.push({
      key:
        "gender",

      label:
        capitalize(
          selectedGender
        ),

      clear: () =>
        updateFilters({
          gender: "",
          category: "",
        }),
    });
  }

  /*
   * Age
   */

  if (selectedAgeGroup) {
    activeFilters.push({
      key:
        "ageGroup",

      label:
        capitalize(
          selectedAgeGroup
        ),

      clear: () =>
        updateFilters({
          ageGroup: "",
        }),
    });
  }

  /*
   * Category
   */

  if (selectedCategory) {
    activeFilters.push({
      key:
        "category",

      label:
        capitalize(
          categoryLabel
        ) ||
        "Category",

      clear: () =>
        updateFilters({
          category: "",
        }),
    });
  }

  /*
   * Search
   */

  if (searchTerm) {
    activeFilters.push({
      key:
        "search",

      label:
        `“${searchTerm}”`,

      clear: () => {
        setSearchInput("");

        updateFilters({
          search: "",
        });
      },
    });
  }

  /*
   * Minimum price
   */

  if (minPriceParam) {
    activeFilters.push({
      key:
        "minPrice",

      label:
        `From ₹${Number(
          minPriceParam
        ).toLocaleString(
          "en-IN"
        )}`,

      clear: () => {
        setMinPriceInput(
          ""
        );

        updateFilters({
          minPrice: "",
        });
      },
    });
  }

  /*
   * Maximum price
   */

  if (maxPriceParam) {
    activeFilters.push({
      key:
        "maxPrice",

      label:
        `Up to ₹${Number(
          maxPriceParam
        ).toLocaleString(
          "en-IN"
        )}`,

      clear: () => {
        setMaxPriceInput(
          ""
        );

        updateFilters({
          maxPrice: "",
        });
      },
    });
  }

  /*
   * Availability
   */

  if (availableOnly) {
    activeFilters.push({
      key:
        "available",

      label:
        "In stock",

      clear: () =>
        updateFilters({
          available: "",
        }),
    });
  }

  /*
   * Sizes
   */

  selectedSizes.forEach(
    (size) => {
      activeFilters.push({
        key:
          `size-${size}`,

        label:
          `Size ${size}`,

        clear: () =>
          toggleCsvFilter(
            "size",
            size,
            {
              uppercase:
                true,
            }
          ),
      });
    }
  );

  /*
   * Colours
   */

  selectedColors.forEach(
    (color) => {
      activeFilters.push({
        key:
          `color-${color}`,

        label:
          `Colour: ${findOptionLabel(
            filterOptions.colors,
            color
          )}`,

        clear: () =>
          toggleCsvFilter(
            "color",
            color
          ),
      });
    }
  );

  /*
   * Fabrics
   */

  selectedFabrics.forEach(
    (fabric) => {
      activeFilters.push({
        key:
          `fabric-${fabric}`,

        label:
          `Fabric: ${humanize(
            fabric
          )}`,

        clear: () =>
          toggleCsvFilter(
            "fabric",
            fabric
          ),
      });
    }
  );

  /*
   * Brands
   */

  selectedBrands.forEach(
    (brand) => {
      activeFilters.push({
        key:
          `brand-${brand}`,

        label:
          `Brand: ${findOptionLabel(
            filterOptions.brands,
            brand
          )}`,

        clear: () =>
          toggleCsvFilter(
            "brand",
            brand
          ),
      });
    }
  );

  /*
   * Collections
   */

  selectedCollections.forEach(
    (collection) => {
      activeFilters.push({
        key:
          `collection-${collection}`,

        label:
          `Collection: ${findOptionLabel(
            filterOptions.collections,
            collection
          )}`,

        clear: () =>
          toggleCsvFilter(
            "collection",
            collection
          ),
      });
    }
  );

  /*
   * Occasions
   */

  selectedOccasions.forEach(
    (occasion) => {
      activeFilters.push({
        key:
          `occasion-${occasion}`,

        label:
          `Occasion: ${humanize(
            occasion
          )}`,

        clear: () =>
          toggleCsvFilter(
            "occasion",
            occasion
          ),
      });
    }
  );

  /*
   * New Arrival
   */

  if (newArrivalOnly) {
    activeFilters.push({
      key:
        "newArrival",

      label:
        "New Arrival",

      clear: () =>
        updateFilters({
          newArrival: "",
        }),
    });
  }

  /*
   * Best Seller
   */

  if (bestSellerOnly) {
    activeFilters.push({
      key:
        "bestSeller",

      label:
        "Best Seller",

      clear: () =>
        updateFilters({
          bestSeller: "",
        }),
    });
  }

  /*
   * Limited Edition
   */

  if (
    limitedEditionOnly
  ) {
    activeFilters.push({
      key:
        "limitedEdition",

      label:
        "Limited Edition",

      clear: () =>
        updateFilters({
          limitedEdition:
            "",
        }),
    });
  }

  /*
   * =====================================================
   * PAGINATION PAGE NUMBERS
   * =====================================================
   */

  const visiblePageNumbers =
    [];

  const firstVisiblePage =
    Math.max(
      1,
      currentPage - 2
    );

  const lastVisiblePage =
    Math.min(
      pagination.totalPages,
      currentPage + 2
    );

  for (
    let page =
      firstVisiblePage;

    page <=
    lastVisiblePage;

    page += 1
  ) {
    visiblePageNumbers.push(
      page
    );
  }

  /*
   * =====================================================
   * PRODUCT FILTER COMPONENT PROPS
   * =====================================================
   */

  const filterProps = {
    fixedGender,

    selectedGender,
    selectedAgeGroup,
    selectedCategory,

    selectedSizes,
    selectedColors,
    selectedFabrics,
    selectedBrands,
    selectedCollections,
    selectedOccasions,

    availableOnly,


    newArrivalOnly,
    bestSellerOnly,
    limitedEditionOnly,

    categoryTree,
    filterOptions,

    minPriceInput,
    maxPriceInput,

    /*
     * Basic filters
     */

    onGenderChange:
      handleGenderChange,

    onAgeGroupChange:
      (value) =>
        updateFilters({
          ageGroup:
            value,
        }),

    onCategoryChange:
      (value) =>
        updateFilters({
          category:
            value,
        }),

    /*
     * Advanced multi-select
     */

    onSizeToggle:
      (value) =>
        toggleCsvFilter(
          "size",
          value,
          {
            uppercase:
              true,
          }
        ),

    onColorToggle:
      (value) =>
        toggleCsvFilter(
          "color",
          value
        ),

    onFabricToggle:
      (value) =>
        toggleCsvFilter(
          "fabric",
          value
        ),

    onBrandToggle:
      (value) =>
        toggleCsvFilter(
          "brand",
          value
        ),

    onCollectionToggle:
      (value) =>
        toggleCsvFilter(
          "collection",
          value
        ),

    onOccasionToggle:
      (value) =>
        toggleCsvFilter(
          "occasion",
          value
        ),

    /*
     * Availability
     */

    onAvailableChange:
      (value) =>
        updateFilters({
          available:
            value
              ? "true"
              : "",
        }),

    /*
     * Special
     */

    onNewArrivalChange:
      (value) =>
        updateFilters({
          newArrival:
            value
              ? "true"
              : "",
        }),

    onBestSellerChange:
      (value) =>
        updateFilters({
          bestSeller:
            value
              ? "true"
              : "",
        }),

    onLimitedEditionChange:
      (value) =>
        updateFilters({
          limitedEdition:
            value
              ? "true"
              : "",
        }),

    /*
     * Price
     */

    onMinPriceChange:
      setMinPriceInput,

    onMaxPriceChange:
      setMaxPriceInput,

    onApplyPrice:
      handleApplyPrice,

    /*
     * Clear
     */

    onClearFilters:
      clearFilters,
  };

  /*
   * =====================================================
   * UI
   * =====================================================
   */

  return (
    <main className="min-h-screen bg-stone-50">
      {/* HERO */}
      <section className="border-b border-neutral-200 bg-neutral-950 px-6 py-16 text-white lg:px-8">
        <div className="mx-auto max-w-7xl">
          <p className="text-xs tracking-[0.3em] text-amber-300">
            ÉLÉGANCE CATALOGUE
          </p>

          <h1 className="mt-5 font-serif text-5xl sm:text-6xl">
            {pageHeading}
          </h1>

          <p className="mt-5 max-w-2xl leading-8 text-neutral-300">
            Discover refined clothing selected
            by gender, age, occasion, category
            and personal style.
          </p>

          {/* SEARCH */}
          <form
            onSubmit={
              handleSearchSubmit
            }
            className="mt-9 flex max-w-2xl bg-white"
          >
            <label
              htmlFor="product-search"
              className="sr-only"
            >
              Search products
            </label>

            <div className="flex flex-1 items-center gap-3 px-5">
              <Search
                size={19}
                className="text-neutral-500"
              />

              <input
                id="product-search"
                type="search"
                value={
                  searchInput
                }
                onChange={(
                  event
                ) =>
                  setSearchInput(
                    event.target
                      .value
                  )
                }
                placeholder="Search by product, brand, fabric or occasion"
                autoComplete="off"
                spellCheck="false"
                className="h-14 w-full bg-transparent text-sm text-neutral-950 outline-none"
              />
              {isSearchDebouncing && (
                <span className="hidden shrink-0 text-xs font-medium text-amber-700 sm:inline">
                  Searching...
                </span>
              )}
            </div>

            <button
              type="submit"
              className="bg-amber-700 px-7 text-sm font-semibold text-white transition hover:bg-amber-800"
            >
              Search
            </button>
          </form>
        </div>
      </section>

      {/* CATALOGUE */}
      <section className="px-6 py-12 lg:px-8">
        <div className="mx-auto max-w-7xl">
          {/* RESULT COUNT + SORT */}
          <div className="flex flex-col justify-between gap-5 border-b border-neutral-200 pb-6 sm:flex-row sm:items-center">
            <div>
              <p className="text-sm text-neutral-600">
                {status.loading
                  ? "Loading products..."
                  : `${pagination.totalProducts} product${
                      pagination.totalProducts ===
                      1
                        ? ""
                        : "s"
                    } found`}
              </p>

              {status.refreshing && (
                <span className="inline-flex items-center gap-2 text-xs font-semibold text-amber-700">
                  <span className="h-3 w-3 animate-spin rounded-full border-2 border-amber-700 border-t-transparent"/>

                  Updating results...
                </span>
              )}
            </div>

            <div className="flex items-center gap-3">
              {/* MOBILE FILTER BUTTON */}
              <button
                type="button"
                onClick={() =>
                  setIsMobileFiltersOpen(
                    true
                  )
                }
                className="flex h-12 items-center gap-2 border border-neutral-300 bg-white px-4 text-sm font-semibold lg:hidden"
              >
                <SlidersHorizontal
                  size={17}
                />

                Filters

                {activeFilters.length >
                  0 && (
                  <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-neutral-950 px-1 text-[10px] text-white">
                    {
                      activeFilters.length
                    }
                  </span>
                )}
              </button>

              {/* SORT */}
              <label
                htmlFor="product-sort"
                className="sr-only"
              >
                Sort products
              </label>

              <select
                id="product-sort"
                value={
                  selectedSort
                }
                onChange={(
                  event
                ) =>
                  updateFilters({
                    sort:
                      event.target
                        .value,
                  })
                }
                className="h-12 border border-neutral-300 bg-white px-4 text-sm text-neutral-800 outline-none focus:border-neutral-950"
              >
                <option value="newest">
                  Newest
                </option>

                <option value="oldest">
                  Oldest
                </option>

                <option value="price-low">
                  Price: Low to High
                </option>

                <option value="price-high">
                  Price: High to Low
                </option>

                <option value="rating">
                  Top Rated
                </option>

                <option value="best-selling">
                  Best Selling
                </option>

                <option value="name">
                  Name: A to Z
                </option>
              </select>
            </div>
          </div>

          {/* ACTIVE FILTER CHIPS */}
          {activeFilters.length >
            0 && (
            <div className="flex flex-wrap gap-2 border-b border-neutral-200 py-5">
              {activeFilters.map(
                (filter) => (
                  <button
                    key={
                      filter.key
                    }
                    type="button"
                    onClick={
                      filter.clear
                    }
                    className="flex items-center gap-2 rounded-full border border-neutral-300 bg-white px-4 py-2 text-xs font-medium text-neutral-700 transition hover:border-neutral-950"
                  >
                    {
                      filter.label
                    }

                    <X
                      size={13}
                    />
                  </button>
                )
              )}

              <button
                type="button"
                onClick={
                  clearFilters
                }
                className="px-3 py-2 text-xs font-semibold text-amber-700 underline underline-offset-4"
              >
                Clear all
              </button>
            </div>
          )}

          {/* FILTER SIDEBAR + PRODUCTS */}
          <div className="mt-10 grid gap-10 lg:grid-cols-[270px_1fr]">
            {/* DESKTOP FILTER */}
            <aside className="hidden h-fit border border-neutral-200 bg-white p-6 lg:sticky lg:top-28 lg:block">
              <ProductFilters
                {...filterProps}
              />
            </aside>

            {/* PRODUCTS */}
            <div>
              {/* ERROR */}
              {status.error && (
                <div className="mb-8 flex flex-col items-start justify-between gap-5 border border-red-200 bg-red-50 p-6 sm:flex-row sm:items-center">
                  <div className="flex items-start gap-3 text-red-800">
                    <CircleAlert
                      size={21}
                      className="mt-0.5 shrink-0"
                    />

                    <div>
                      <p className="font-semibold">
                        {hasLoadedProductsRef.current
                          ? "Catalogue could not be updated"
                          : "Catalogue could not be loaded"}
                      </p>

                      <p className="mt-1 text-sm">
                        {
                          status.error
                        }
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      setRetryCount(
                        (count) =>
                          count + 1
                      )
                    }
                    className="bg-red-800 px-5 py-3 text-sm font-semibold text-white"
                  >
                    Try again
                  </button>
                </div>
              )}

              {/* PRODUCT GRID */}
              <div
                className={`grid gap-x-6 gap-y-14 transition-opacity duration-200 sm:grid-cols-2 xl:grid-cols-3 ${
                  status.refreshing
                    ? "opacity-60"
                    : "opacity-100"
                }`}
                aria-busy={
                  status.loading ||
                  status.refreshing
                }
              >
                {/* SKELETONS */}
                {status.loading &&
                  Array.from({
                    length:
                      PRODUCTS_PER_PAGE,
                  }).map(
                    (
                      _,
                      index
                    ) => (
                      <ProductCardSkeleton
                        key={
                          index
                        }
                      />
                    )
                  )}

                {/* PRODUCTS */}
                {!status.loading &&
                  products.map(
                    (
                      product
                    ) => (
                      <ProductCard
                        key={
                          product._id
                        }
                        product={
                          product
                        }
                      />
                    )
                  )}
              </div>

              {/* EMPTY STATE */}
              {!status.loading &&
              !status.refreshing &&
              !status.error &&
              products.length ===
                  0 && (
                  <div className="border border-neutral-200 bg-white px-6 py-16 text-center">
                    <Search
                      size={42}
                      className="mx-auto text-neutral-400"
                    />

                    <h2 className="mt-6 font-serif text-3xl text-neutral-950">
                      No matching products
                    </h2>

                    <p className="mx-auto mt-4 max-w-md leading-7 text-neutral-600">
                      Try removing some
                      filters or searching
                      for another style,
                      fabric or occasion.
                    </p>

                    <button
                      type="button"
                      onClick={
                        clearFilters
                      }
                      className="mt-7 bg-neutral-950 px-7 py-4 text-sm font-semibold text-white"
                    >
                      Clear all filters
                    </button>
                  </div>
                )}

              {/* PAGINATION */}
              {!status.loading &&
                !status.refreshing &&
                pagination.totalPages >
                  1 && (
                  <nav
                    className="mt-16 flex flex-wrap items-center justify-center gap-2"
                    aria-label="Product pagination"
                  >
                    {/* PREVIOUS */}
                    <button
                      type="button"
                      onClick={() =>
                        changePage(
                          currentPage -
                            1
                        )
                      }
                      disabled={
                        !pagination.hasPreviousPage
                      }
                      className="flex h-11 items-center gap-2 border border-neutral-300 bg-white px-4 text-sm font-semibold transition hover:border-neutral-950 disabled:cursor-not-allowed disabled:text-neutral-300"
                    >
                      <ArrowLeft
                        size={16}
                      />

                      Previous
                    </button>

                    {/* FIRST PAGE */}
                    {firstVisiblePage >
                      1 && (
                      <>
                        <button
                          type="button"
                          onClick={() =>
                            changePage(
                              1
                            )
                          }
                          className="h-11 min-w-11 border border-neutral-300 bg-white px-3 text-sm font-semibold"
                        >
                          1
                        </button>

                        {firstVisiblePage >
                          2 && (
                          <span className="px-2 text-neutral-400">
                            …
                          </span>
                        )}
                      </>
                    )}

                    {/* CURRENT WINDOW */}
                    {visiblePageNumbers.map(
                      (
                        pageNumber
                      ) => (
                        <button
                          key={
                            pageNumber
                          }
                          type="button"
                          onClick={() =>
                            changePage(
                              pageNumber
                            )
                          }
                          aria-current={
                            pageNumber ===
                            currentPage
                              ? "page"
                              : undefined
                          }
                          className={`h-11 min-w-11 border px-3 text-sm font-semibold ${
                            pageNumber ===
                            currentPage
                              ? "border-neutral-950 bg-neutral-950 text-white"
                              : "border-neutral-300 bg-white text-neutral-800 hover:border-neutral-950"
                          }`}
                        >
                          {
                            pageNumber
                          }
                        </button>
                      )
                    )}

                    {/* LAST PAGE */}
                    {lastVisiblePage <
                      pagination.totalPages && (
                      <>
                        {lastVisiblePage <
                          pagination.totalPages -
                            1 && (
                          <span className="px-2 text-neutral-400">
                            …
                          </span>
                        )}

                        <button
                          type="button"
                          onClick={() =>
                            changePage(
                              pagination.totalPages
                            )
                          }
                          className="h-11 min-w-11 border border-neutral-300 bg-white px-3 text-sm font-semibold"
                        >
                          {
                            pagination.totalPages
                          }
                        </button>
                      </>
                    )}

                    {/* NEXT */}
                    <button
                      type="button"
                      onClick={() =>
                        changePage(
                          currentPage +
                            1
                        )
                      }
                      disabled={
                        !pagination.hasNextPage
                      }
                      className="flex h-11 items-center gap-2 border border-neutral-300 bg-white px-4 text-sm font-semibold transition hover:border-neutral-950 disabled:cursor-not-allowed disabled:text-neutral-300"
                    >
                      Next

                      <ArrowRight
                        size={16}
                      />
                    </button>
                  </nav>
                )}
            </div>
          </div>
        </div>
      </section>

      {/* MOBILE FILTER DRAWER */}
      {isMobileFiltersOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          {/* BACKDROP */}
          <button
            type="button"
            className="absolute inset-0 bg-black/60"
            onClick={() =>
              setIsMobileFiltersOpen(
                false
              )
            }
            aria-label="Close filters"
          />

          {/* DRAWER */}
          <aside className="absolute right-0 top-0 h-full w-[90%] max-w-sm overflow-y-auto bg-white p-6 shadow-2xl">
            <div className="mb-5 flex items-center justify-between border-b border-neutral-200 pb-5">
              <h2 className="font-serif text-2xl">
                Filter products
              </h2>

              <button
                type="button"
                onClick={() =>
                  setIsMobileFiltersOpen(
                    false
                  )
                }
                className="flex h-10 w-10 items-center justify-center rounded-full bg-neutral-100"
                aria-label="Close filter drawer"
              >
                <X
                  size={20}
                />
              </button>
            </div>

            {/* SAME FILTER COMPONENT */}
            <ProductFilters
              {...filterProps}
            />

            <button
              type="button"
              onClick={() =>
                setIsMobileFiltersOpen(
                  false
                )
              }
              className="sticky bottom-0 mt-4 w-full bg-neutral-950 px-6 py-4 text-sm font-semibold text-white"
            >
              View{" "}
              {
                pagination.totalProducts
              }{" "}
              products
            </button>
          </aside>
        </div>
      )}
    </main>
  );
}

export default Products;