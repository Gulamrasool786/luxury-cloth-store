import Category from "../models/Category.js";
import { CATEGORY_TYPES } from "../constants/categoryConstants.js";

function validateCategoryType(type) {
  return !type || CATEGORY_TYPES.includes(type);
}

function buildCategoryTree(categories) {
  const categoryMap = new Map();
  const roots = [];

  for (const category of categories) {
    const categoryId = category._id.toString();

    categoryMap.set(categoryId, {
      ...category,
      _id: categoryId,
      parent: category.parent
        ? category.parent.toString()
        : null,
      children: [],
    });
  }

  for (const category of categoryMap.values()) {
    if (!category.parent) {
      roots.push(category);
      continue;
    }

    const parentCategory = categoryMap.get(category.parent);

    if (parentCategory) {
      parentCategory.children.push(category);
    }
  }

  return roots;
}

export async function getCategories(req, res) {
  const { type, featured, active = "true" } = req.query;

  if (!validateCategoryType(type)) {
    return res.status(400).json({
      success: false,
      message: `Invalid category type. Allowed values: ${CATEGORY_TYPES.join(
        ", "
      )}`,
    });
  }

  const filter = {};

  if (type) {
    filter.type = type;
  }

  if (active === "true" || active === "false") {
    filter.isActive = active === "true";
  }

  if (featured === "true" || featured === "false") {
    filter.isFeatured = featured === "true";
  }

  const categories = await Category.find(filter)
    .sort({
      displayOrder: 1,
      name: 1,
    })
    .lean();

  return res.status(200).json({
    success: true,
    count: categories.length,
    data: categories,
  });
}

export async function getCategoryTree(req, res) {
  const { type } = req.query;

  if (!validateCategoryType(type)) {
    return res.status(400).json({
      success: false,
      message: `Invalid root category type. Allowed values: ${CATEGORY_TYPES.join(
        ", "
      )}`,
    });
  }

  const categories = await Category.find({
    isActive: true,
  })
    .sort({
      displayOrder: 1,
      name: 1,
    })
    .lean();

  let categoryTree = buildCategoryTree(categories);

  if (type) {
    categoryTree = categoryTree.filter(
      (category) => category.type === type
    );
  }

  return res.status(200).json({
    success: true,
    count: categoryTree.length,
    totalDocuments: categories.length,
    data: categoryTree,
  });
}

export async function getCategoryByPath(req, res) {
  const requestedPath = req.query.path;

  if (!requestedPath) {
    return res.status(400).json({
      success: false,
      message: "Category path is required",
    });
  }

  const normalizedPath = requestedPath.startsWith("/")
    ? requestedPath.toLowerCase()
    : `/${requestedPath.toLowerCase()}`;

  const category = await Category.findOne({
    path: normalizedPath,
    isActive: true,
  }).lean();

  if (!category) {
    return res.status(404).json({
      success: false,
      message: `Category not found for path: ${normalizedPath}`,
    });
  }

  const children = await Category.find({
    parent: category._id,
    isActive: true,
  })
    .sort({
      displayOrder: 1,
      name: 1,
    })
    .lean();

  return res.status(200).json({
    success: true,
    data: {
      ...category,
      children,
    },
  });
}