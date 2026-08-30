import dotenv from "dotenv";
import { v2 as cloudinary } from "cloudinary";

dotenv.config({
  path: "./.env",
  quiet: true,
});

const cloudName = String(
  process.env.CLOUDINARY_CLOUD_NAME || ""
).trim();

const apiKey = String(
  process.env.CLOUDINARY_API_KEY || ""
).trim();

const apiSecret = String(
  process.env.CLOUDINARY_API_SECRET || ""
).trim();

console.log("Configuration:", {
  cloudName,
  apiKeyLoaded: Boolean(apiKey),
  apiSecretLoaded: Boolean(apiSecret),
});

cloudinary.config({
  cloud_name: cloudName,
  api_key: apiKey,
  api_secret: apiSecret,
  secure: true,
});

/*
 * A tiny 1 × 1 PNG image.
 * This removes file size, Multer and React
 * from the test completely.
 */
const tinyImage =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Y9Z5p8AAAAASUVORK5CYII=";

async function testUpload() {
  console.time("cloudinary-upload");

  try {
    console.log(
      "Starting isolated Cloudinary upload..."
    );

    const uploadPromise =
      cloudinary.uploader.upload(
        tinyImage,
        {
          folder:
            "elegance/debug",

          public_id:
            `connection-test-${Date.now()}`,

          resource_type:
            "image",

          overwrite: false,
        }
      );

    const timeoutPromise =
      new Promise((_, reject) => {
        setTimeout(() => {
          const error = new Error(
            "Isolated upload timed out after 60 seconds."
          );

          error.code =
            "ISOLATED_UPLOAD_TIMEOUT";

          reject(error);
        }, 60000);
      });

    const result =
      await Promise.race([
        uploadPromise,
        timeoutPromise,
      ]);

    console.timeEnd(
      "cloudinary-upload"
    );

    console.log(
      "UPLOAD SUCCESSFUL:",
      {
        publicId:
          result.public_id,

        url:
          result.secure_url,

        format:
          result.format,

        bytes:
          result.bytes,
      }
    );
  } catch (error) {
    console.timeEnd(
      "cloudinary-upload"
    );

    console.error(
      "UPLOAD FAILED:",
      {
        name:
          error?.name,

        message:
          error?.message,

        code:
          error?.code,

        httpCode:
          error?.http_code,

        error:
          error?.error,

        stack:
          error?.stack,
      }
    );

    process.exitCode = 1;
  }
}

testUpload();