import crypto from "crypto";

import {
  getCloudinaryClient,
} from "../config/cloudinary.js";

const CLOUDINARY_TIMEOUT_MS =
  120000;

const allowedMimeTypes = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/avif",
]);

function normalizeMimeType(mimeType) {
  const normalizedMimeType =
    String(mimeType || "")
      .trim()
      .toLowerCase();

  if (
    !allowedMimeTypes.has(
      normalizedMimeType
    )
  ) {
    throw new Error(
      `Unsupported image type "${normalizedMimeType}".`
    );
  }

  return normalizedMimeType;
}

function normalizePublicId(value) {
  const normalized = String(
    value || "product"
  )
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-_]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .replace(/-{2,}/g, "-");

  return normalized || "product";
}

function createUniquePublicId(
  publicId
) {
  const basePublicId =
    normalizePublicId(publicId);

  const uniquePart =
    crypto
      .randomUUID()
      .replace(/-/g, "")
      .slice(0, 10);

  return `${basePublicId}-${Date.now()}-${uniquePart}`;
}

function createDataUri(
  fileBuffer,
  mimeType
) {
  const base64Image =
    fileBuffer.toString("base64");

  return `data:${mimeType};base64,${base64Image}`;
}

function getCloudinaryErrorMessage(
  error
) {
  if (error?.message) {
    return error.message;
  }

  if (error?.error?.message) {
    return error.error.message;
  }

  if (
    error?.response?.data?.error
      ?.message
  ) {
    return error.response.data.error
      .message;
  }

  if (error?.http_code) {
    return `Cloudinary returned status ${error.http_code}.`;
  }

  return "Cloudinary image upload failed.";
}

function createTimeoutPromise(
  timeoutMilliseconds
) {
  return new Promise(
    (_, reject) => {
      setTimeout(() => {
        const error = new Error(
          `Cloudinary image upload timed out after ${
            timeoutMilliseconds /
            1000
          } seconds.`
        );

        error.code =
          "CLOUDINARY_UPLOAD_TIMEOUT";

        reject(error);
      }, timeoutMilliseconds);
    }
  );
}

export async function uploadImageBuffer(
  fileBuffer,
  {
    folder = "elegance/products",
    publicId = "product",
    mimeType,
  } = {}
) {
  if (!Buffer.isBuffer(fileBuffer)) {
    throw new Error(
      "The uploaded image buffer is invalid."
    );
  }

  if (fileBuffer.length === 0) {
    throw new Error(
      "The uploaded image file is empty."
    );
  }

  const normalizedMimeType =
    normalizeMimeType(mimeType);

  const cloudinary =
    getCloudinaryClient();

  const uniquePublicId =
    createUniquePublicId(publicId);

  const dataUri = createDataUri(
    fileBuffer,
    normalizedMimeType
  );

  console.log(
    "Starting Cloudinary data-URI upload:",
    {
      folder,
      publicId:
        uniquePublicId,

      mimeType:
        normalizedMimeType,

      bufferSizeMB: Number(
        (
          fileBuffer.length /
          (1024 * 1024)
        ).toFixed(2)
      ),
    }
  );

  try {
    const uploadPromise =
      cloudinary.uploader.upload(
        dataUri,
        {
          folder,

          public_id:
            uniquePublicId,

          resource_type:
            "image",

          overwrite: false,

          unique_filename:
            false,

          use_filename: false,

          secure: true,
        }
      );

    const result =
      await Promise.race([
        uploadPromise,

        createTimeoutPromise(
          CLOUDINARY_TIMEOUT_MS
        ),
      ]);

    if (
      !result?.public_id ||
      !result?.secure_url
    ) {
      throw new Error(
        "Cloudinary returned incomplete image information."
      );
    }

    console.log(
      "Cloudinary image uploaded successfully:",
      {
        publicId:
          result.public_id,

        format:
          result.format,

        width:
          result.width,

        height:
          result.height,

        bytes:
          result.bytes,
      }
    );

    return {
      publicId:
        result.public_id,

      url:
        result.secure_url,

      width:
        result.width,

      height:
        result.height,

      format:
        result.format,

      bytes:
        result.bytes,
    };
  } catch (error) {
    console.error(
      "Cloudinary image upload failed:",
      {
        name:
          error?.name,

        message:
          getCloudinaryErrorMessage(
            error
          ),

        code:
          error?.code,

        httpCode:
          error?.http_code,
      }
    );

    const uploadError =
      new Error(
        getCloudinaryErrorMessage(
          error
        )
      );

    uploadError.code =
      error?.code ||
      "CLOUDINARY_UPLOAD_FAILED";

    uploadError.http_code =
      error?.http_code;

    throw uploadError;
  }
}

export async function deleteCloudinaryImage(
  publicId
) {
  const normalizedPublicId =
    String(publicId || "").trim();

  if (!normalizedPublicId) {
    return;
  }

  try {
    const cloudinary =
      getCloudinaryClient();

    const result =
      await cloudinary.uploader.destroy(
        normalizedPublicId,
        {
          resource_type:
            "image",

          invalidate: true,
        }
      );

    console.log(
      "Cloudinary cleanup result:",
      {
        publicId:
          normalizedPublicId,

        result:
          result?.result,
      }
    );

    return result;
  } catch (error) {
    console.error(
      "Cloudinary cleanup failed:",
      {
        publicId:
          normalizedPublicId,

        message:
          getCloudinaryErrorMessage(
            error
          ),
      }
    );
  }
}