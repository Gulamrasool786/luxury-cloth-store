import "dotenv/config";
import mongoose from "mongoose";
import connectDB from "../config/db.js";
import Category from "../models/Category.js";

const genderRoots = [
  {
    name: "Women",
    slug: "women",
    path: "/women",
    type: "gender",
    description:
      "Luxury clothing, occasion wear and everyday elegance for women.",
    genders: ["women"],
    ageGroups: ["teen", "adult"],
    displayOrder: 1,
    isFeatured: true,
  },
  {
    name: "Men",
    slug: "men",
    path: "/men",
    type: "gender",
    description:
      "Refined formal, casual and traditional fashion for men.",
    genders: ["men"],
    ageGroups: ["teen", "adult"],
    displayOrder: 2,
    isFeatured: true,
  },
  {
    name: "Kids",
    slug: "kids",
    path: "/kids",
    type: "gender",
    description:
      "Premium clothing for newborns, toddlers, children and teenagers.",
    genders: ["kids"],
    ageGroups: ["newborn", "toddler", "child", "teen"],
    displayOrder: 3,
    isFeatured: true,
  },
  {
    name: "Unisex",
    slug: "unisex",
    path: "/unisex",
    type: "gender",
    description:
      "Modern clothing and accessories designed for everyone.",
    genders: ["unisex"],
    ageGroups: ["teen", "adult"],
    displayOrder: 4,
    isFeatured: false,
  },
];

const ageGroupRoots = [
  {
    name: "Newborn",
    slug: "newborn",
    path: "/age/newborn",
    type: "ageGroup",
    ageGroups: ["newborn"],
    displayOrder: 1,
  },
  {
    name: "Toddler",
    slug: "toddler",
    path: "/age/toddler",
    type: "ageGroup",
    ageGroups: ["toddler"],
    displayOrder: 2,
  },
  {
    name: "Children",
    slug: "children",
    path: "/age/children",
    type: "ageGroup",
    ageGroups: ["child"],
    displayOrder: 3,
  },
  {
    name: "Teen",
    slug: "teen",
    path: "/age/teen",
    type: "ageGroup",
    ageGroups: ["teen"],
    displayOrder: 4,
  },
  {
    name: "Adults",
    slug: "adults",
    path: "/age/adults",
    type: "ageGroup",
    ageGroups: ["adult"],
    displayOrder: 5,
  },
];

const mainCategories = [
  {
    name: "Dresses",
    slug: "dresses",
    path: "/women/dresses",
    parentPath: "/women",
    type: "category",
    genders: ["women"],
    ageGroups: ["teen", "adult"],
    displayOrder: 1,
  },
  {
    name: "Ethnic Wear",
    slug: "ethnic-wear",
    path: "/women/ethnic-wear",
    parentPath: "/women",
    type: "category",
    genders: ["women"],
    ageGroups: ["teen", "adult"],
    displayOrder: 2,
  },
  {
    name: "Tops and Shirts",
    slug: "tops-and-shirts",
    path: "/women/tops-and-shirts",
    parentPath: "/women",
    type: "category",
    genders: ["women"],
    ageGroups: ["teen", "adult"],
    displayOrder: 3,
  },
  {
    name: "Jeans and Trousers",
    slug: "jeans-and-trousers",
    path: "/women/jeans-and-trousers",
    parentPath: "/women",
    type: "category",
    genders: ["women"],
    ageGroups: ["teen", "adult"],
    displayOrder: 4,
  },
  {
    name: "Jackets and Coats",
    slug: "jackets-and-coats",
    path: "/women/jackets-and-coats",
    parentPath: "/women",
    type: "category",
    genders: ["women"],
    ageGroups: ["teen", "adult"],
    displayOrder: 5,
  },
  {
    name: "Activewear",
    slug: "activewear",
    path: "/women/activewear",
    parentPath: "/women",
    type: "category",
    genders: ["women"],
    ageGroups: ["teen", "adult"],
    displayOrder: 6,
  },

  {
    name: "Shirts",
    slug: "shirts",
    path: "/men/shirts",
    parentPath: "/men",
    type: "category",
    genders: ["men"],
    ageGroups: ["teen", "adult"],
    displayOrder: 1,
  },
  {
    name: "T-Shirts",
    slug: "t-shirts",
    path: "/men/t-shirts",
    parentPath: "/men",
    type: "category",
    genders: ["men"],
    ageGroups: ["teen", "adult"],
    displayOrder: 2,
  },
  {
    name: "Jeans and Trousers",
    slug: "jeans-and-trousers",
    path: "/men/jeans-and-trousers",
    parentPath: "/men",
    type: "category",
    genders: ["men"],
    ageGroups: ["teen", "adult"],
    displayOrder: 3,
  },
  {
    name: "Suits and Blazers",
    slug: "suits-and-blazers",
    path: "/men/suits-and-blazers",
    parentPath: "/men",
    type: "category",
    genders: ["men"],
    ageGroups: ["adult"],
    displayOrder: 4,
  },
  {
    name: "Ethnic Wear",
    slug: "ethnic-wear",
    path: "/men/ethnic-wear",
    parentPath: "/men",
    type: "category",
    genders: ["men"],
    ageGroups: ["teen", "adult"],
    displayOrder: 5,
  },
  {
    name: "Jackets and Coats",
    slug: "jackets-and-coats",
    path: "/men/jackets-and-coats",
    parentPath: "/men",
    type: "category",
    genders: ["men"],
    ageGroups: ["teen", "adult"],
    displayOrder: 6,
  },

  {
    name: "Girls",
    slug: "girls",
    path: "/kids/girls",
    parentPath: "/kids",
    type: "category",
    genders: ["kids"],
    ageGroups: ["toddler", "child", "teen"],
    displayOrder: 1,
  },
  {
    name: "Boys",
    slug: "boys",
    path: "/kids/boys",
    parentPath: "/kids",
    type: "category",
    genders: ["kids"],
    ageGroups: ["toddler", "child", "teen"],
    displayOrder: 2,
  },
  {
    name: "Baby Clothing",
    slug: "baby-clothing",
    path: "/kids/baby-clothing",
    parentPath: "/kids",
    type: "category",
    genders: ["kids"],
    ageGroups: ["newborn", "toddler"],
    displayOrder: 3,
  },
  {
    name: "Party Wear",
    slug: "party-wear",
    path: "/kids/party-wear",
    parentPath: "/kids",
    type: "category",
    genders: ["kids"],
    ageGroups: ["toddler", "child", "teen"],
    displayOrder: 4,
  },
  {
    name: "Traditional Wear",
    slug: "traditional-wear",
    path: "/kids/traditional-wear",
    parentPath: "/kids",
    type: "category",
    genders: ["kids"],
    ageGroups: ["toddler", "child", "teen"],
    displayOrder: 5,
  },

  {
    name: "Hoodies",
    slug: "hoodies",
    path: "/unisex/hoodies",
    parentPath: "/unisex",
    type: "category",
    genders: ["unisex"],
    ageGroups: ["teen", "adult"],
    displayOrder: 1,
  },
  {
    name: "Jackets",
    slug: "jackets",
    path: "/unisex/jackets",
    parentPath: "/unisex",
    type: "category",
    genders: ["unisex"],
    ageGroups: ["teen", "adult"],
    displayOrder: 2,
  },
  {
    name: "Accessories",
    slug: "accessories",
    path: "/unisex/accessories",
    parentPath: "/unisex",
    type: "category",
    genders: ["unisex"],
    ageGroups: ["teen", "adult"],
    displayOrder: 3,
  },
];

const subcategories = [
  {
    name: "Evening Dresses",
    slug: "evening-dresses",
    path: "/women/dresses/evening-dresses",
    parentPath: "/women/dresses",
    type: "subcategory",
    genders: ["women"],
    ageGroups: ["teen", "adult"],
    displayOrder: 1,
  },
  {
    name: "Party Dresses",
    slug: "party-dresses",
    path: "/women/dresses/party-dresses",
    parentPath: "/women/dresses",
    type: "subcategory",
    genders: ["women"],
    ageGroups: ["teen", "adult"],
    displayOrder: 2,
  },
  {
    name: "Casual Dresses",
    slug: "casual-dresses",
    path: "/women/dresses/casual-dresses",
    parentPath: "/women/dresses",
    type: "subcategory",
    genders: ["women"],
    ageGroups: ["teen", "adult"],
    displayOrder: 3,
  },
  {
    name: "Sarees",
    slug: "sarees",
    path: "/women/ethnic-wear/sarees",
    parentPath: "/women/ethnic-wear",
    type: "subcategory",
    genders: ["women"],
    ageGroups: ["teen", "adult"],
    displayOrder: 1,
  },
  {
    name: "Kurtas and Suits",
    slug: "kurtas-and-suits",
    path: "/women/ethnic-wear/kurtas-and-suits",
    parentPath: "/women/ethnic-wear",
    type: "subcategory",
    genders: ["women"],
    ageGroups: ["teen", "adult"],
    displayOrder: 2,
  },
  {
    name: "Lehengas",
    slug: "lehengas",
    path: "/women/ethnic-wear/lehengas",
    parentPath: "/women/ethnic-wear",
    type: "subcategory",
    genders: ["women"],
    ageGroups: ["teen", "adult"],
    displayOrder: 3,
  },
  {
    name: "Formal Shirts",
    slug: "formal-shirts",
    path: "/men/shirts/formal-shirts",
    parentPath: "/men/shirts",
    type: "subcategory",
    genders: ["men"],
    ageGroups: ["teen", "adult"],
    displayOrder: 1,
  },
  {
    name: "Casual Shirts",
    slug: "casual-shirts",
    path: "/men/shirts/casual-shirts",
    parentPath: "/men/shirts",
    type: "subcategory",
    genders: ["men"],
    ageGroups: ["teen", "adult"],
    displayOrder: 2,
  },
  {
    name: "Kurtas",
    slug: "kurtas",
    path: "/men/ethnic-wear/kurtas",
    parentPath: "/men/ethnic-wear",
    type: "subcategory",
    genders: ["men"],
    ageGroups: ["teen", "adult"],
    displayOrder: 1,
  },
  {
    name: "Sherwanis",
    slug: "sherwanis",
    path: "/men/ethnic-wear/sherwanis",
    parentPath: "/men/ethnic-wear",
    type: "subcategory",
    genders: ["men"],
    ageGroups: ["adult"],
    displayOrder: 2,
  },
];

async function upsertCategory(categoryData) {
  const {
    parentPath,
    genders = [],
    ageGroups = [],
    ...categoryFields
  } = categoryData;

  let parent = null;

  if (parentPath) {
    parent = await Category.findOne({
      path: parentPath,
    });

    if (!parent) {
      throw new Error(
        `Parent category was not found: ${parentPath}`
      );
    }
  }

  return Category.findOneAndUpdate(
    {
      path: categoryFields.path,
    },
    {
      $set: {
        ...categoryFields,
        parent: parent?._id || null,

        audience: {
          genders,
          ageGroups,
        },

        isActive: true,

        seo: {
          title: `${categoryFields.name} | ÉLÉGANCE`,
          description:
            categoryFields.description ||
            `Discover the ${categoryFields.name} collection at ÉLÉGANCE.`,
        },
      },
    },
    {
        returnDocument: "after",
        upsert: true,
        runValidators:true,
        setDefaultsOnInsert: true, 
    }
  );
}

async function seedCategories() {
  try {
    await connectDB();

    console.log("Starting category seed...");

    for (const category of genderRoots) {
      await upsertCategory(category);
    }

    for (const category of ageGroupRoots) {
      await upsertCategory(category);
    }

    for (const category of mainCategories) {
      await upsertCategory(category);
    }

    for (const category of subcategories) {
      await upsertCategory(category);
    }

    const totalCategories = await Category.countDocuments();

    console.log("----------------------------------------");
    console.log("Category seed completed successfully");
    console.log(`Total category documents: ${totalCategories}`);
    console.log("----------------------------------------");
  } catch (error) {
    console.error("Category seed failed:", error);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
    console.log("MongoDB seed connection closed");
  }
}

seedCategories();