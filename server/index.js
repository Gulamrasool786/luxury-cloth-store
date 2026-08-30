import "dotenv/config";

import mongoose from "mongoose";

import app from "./src/app.js";

import connectDB from "./src/config/db.js";

/*
 * This entry file runs only on Vercel.
 * Local development uses src/server.js.
 */
process.env.NODE_ENV =
  "production";

let databaseConnectionPromise =
  null;

async function ensureDatabaseConnection() {
  if (
    mongoose.connection
      .readyState === 1
  ) {
    return mongoose.connection;
  }

  if (
    !databaseConnectionPromise
  ) {
    databaseConnectionPromise =
      connectDB().catch(
        (error) => {
          databaseConnectionPromise =
            null;

          throw error;
        }
      );
  }

  await databaseConnectionPromise;

  return mongoose.connection;
}

export default async function handler(
  request,
  response
) {
  try {
    await ensureDatabaseConnection();

    return app(
      request,
      response
    );
  } catch (error) {
    console.error(
      "Serverless database connection failed:",
      {
        name:
          error?.name,

        message:
          error?.message,

        code:
          error?.code,
      }
    );

    if (
      response.headersSent
    ) {
      return;
    }

    return response
      .status(503)
      .json({
        success: false,

        message:
          "The database service is temporarily unavailable.",
      });
  }
}