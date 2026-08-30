import { v2 as cloudinary } from "cloudinary";

let isConfigured = false;

function getRequiredEnvironmentVariable(
  variableName
) {
  const value = String(
    process.env[variableName] || ""
  ).trim();

  if (!value) {
    throw new Error(
      `Missing Cloudinary configuration: ${variableName}`
    );
  }

  return value;
}

export function verifyCloudinaryConfiguration() {
  const missingVariables = [
    "CLOUDINARY_CLOUD_NAME",
    "CLOUDINARY_API_KEY",
    "CLOUDINARY_API_SECRET",
  ].filter(
    (variableName) =>
      !String(
        process.env[variableName] || ""
      ).trim()
  );

  if (missingVariables.length > 0) {
    throw new Error(
      `Missing Cloudinary configuration: ${missingVariables.join(
        ", "
      )}`
    );
  }

  return true;
}

export function configureCloudinary() {
  verifyCloudinaryConfiguration();

  const cloudName =
    getRequiredEnvironmentVariable(
      "CLOUDINARY_CLOUD_NAME"
    );

  const apiKey =
    getRequiredEnvironmentVariable(
      "CLOUDINARY_API_KEY"
    );

  const apiSecret =
    getRequiredEnvironmentVariable(
      "CLOUDINARY_API_SECRET"
    );

  cloudinary.config({
    cloud_name: cloudName,
    api_key: apiKey,
    api_secret: apiSecret,
    secure: true,
  });

  isConfigured = true;

  return cloudinary;
}

export function getCloudinaryClient() {
  if (!isConfigured) {
    configureCloudinary();
  }

  return cloudinary;
}

export default cloudinary;