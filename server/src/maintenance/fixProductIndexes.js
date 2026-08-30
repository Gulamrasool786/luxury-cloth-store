import "dotenv/config";
import mongoose from "mongoose";
import connectDB from "../config/db.js";
import Product from "../models/Product.js";

const INVALID_INDEX_NAME =
  "genders_1_ageGroups_1_status_1";

async function fixProductIndexes() {
  try {
    await connectDB();

    console.log("Checking product indexes...");

    const currentIndexes =
      await Product.collection.indexes();

    const invalidIndexExists =
      currentIndexes.some(
        (index) =>
          index.name === INVALID_INDEX_NAME
      );

    if (invalidIndexExists) {
      await Product.collection.dropIndex(
        INVALID_INDEX_NAME
      );

      console.log(
        `Dropped invalid index: ${INVALID_INDEX_NAME}`
      );
    } else {
      console.log(
        "Invalid parallel-array index was not present"
      );
    }

    await Product.createIndexes();

    const updatedIndexes =
      await Product.collection.indexes();

    console.log("----------------------------------------");
    console.log("Product indexes are now valid");

    for (const index of updatedIndexes) {
      console.log(index.name);
    }

    console.log("----------------------------------------");
  } catch (error) {
    console.error(
      "Product index repair failed:",
      error
    );

    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();

    console.log(
      "MongoDB maintenance connection closed"
    );
  }
}

fixProductIndexes();