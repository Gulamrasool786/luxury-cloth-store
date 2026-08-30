import api from "./api";

export async function getCategoryTree(type) {
  const response = await api.get("/categories/tree", {
    params: type
      ? {
          type,
        }
      : {},
  });

  return response.data.data;
}

export async function getCategories(filters = {}) {
  const response = await api.get("/categories", {
    params: filters,
  });

  return response.data.data;
}

export async function getCategoryByPath(path) {
  if (!path) {
    throw new Error("Category path is required");
  }

  const response = await api.get(
    "/categories/by-path",
    {
      params: {
        path,
      },
    }
  );

  return response.data.data;
}