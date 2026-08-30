import api from "./api";

export async function getProducts(
  params = {},
  {
    signal,
  }= {}
) {
  const response =
    await api.get(
      "/products",
      {
        params,
        signal,
      }
    );

  return response.data;
}

export async function getProductFilterOptions() {
  const response =
    await api.get(
      "/products/filter-options"
    );

  return (
    response.data?.data ||
    {
      sizes: [],
      colors: [],
      fabrics: [],
      occasions: [],
      brands: [],
      collections: [],
    }
  );
}

export async function getFeaturedProducts(
  limit = 8
) {
  const response =
    await api.get(
      "/products/featured",
      {
        params: {
          limit,
        },
      }
    );

  return response.data.data;
}

export async function getProductBySlug(
  slug
) {
  if (!slug) {
    throw new Error(
      "Product slug is required"
    );
  }

  const response =
    await api.get(
      `/products/${encodeURIComponent(
        slug
      )}`
    );

  return response.data.data;
}