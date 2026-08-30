import dotenv from "dotenv";
import mongoose from "mongoose";

import User from "../src/models/User.js";

dotenv.config();

async function makeAdmin() {
  try {
    const email =
      String(
        process.argv[2] || ""
      )
        .trim()
        .toLowerCase();

    if (!email) {
      throw new Error(
        "Provide the customer email. Example: node scripts/makeAdmin.js admin@example.com"
      );
    }

    const mongoUri =
      process.env.MONGODB_URI ||
      process.env.MONGO_URI ||
      process.env.DATABASE_URL;

    if (!mongoUri) {
      throw new Error(
        "MongoDB connection string is missing from .env."
      );
    }

    await mongoose.connect(
      mongoUri
    );

    const user =
      await User.findOneAndUpdate(
        {
          email,
        },
        {
          $set: {
            role: "admin",
            isActive: true,
          },
        },
        {
          returnDocument:
            "after",
        }
      );

    if (!user) {
      throw new Error(
        `No user was found with email ${email}. Register the account first.`
      );
    }

    console.log(
      `Admin access granted to ${user.email}`
    );
  } catch (error) {
    console.error(
      "Make admin error:",
      error.message
    );

    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
}

makeAdmin();