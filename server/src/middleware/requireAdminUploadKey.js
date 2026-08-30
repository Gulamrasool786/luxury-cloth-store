import crypto from "crypto";

function safeKeyComparison(
  suppliedKey,
  configuredKey
) {
  const suppliedBuffer = Buffer.from(
    suppliedKey
  );

  const configuredBuffer = Buffer.from(
    configuredKey
  );

  if (
    suppliedBuffer.length !==
    configuredBuffer.length
  ) {
    return false;
  }

  return crypto.timingSafeEqual(
    suppliedBuffer,
    configuredBuffer
  );
}

export default function requireAdminUploadKey(
  request,
  response,
  next
) {
  const configuredKey =
    process.env.ADMIN_UPLOAD_KEY;

  if (!configuredKey) {
    response.status(500).json({
      success: false,
      message:
        "ADMIN_UPLOAD_KEY is not configured on the server.",
    });

    return;
  }

  const suppliedKey = String(
    request.headers["x-admin-key"] || ""
  );

  if (
    !suppliedKey ||
    !safeKeyComparison(
      suppliedKey,
      configuredKey
    )
  ) {
    response.status(401).json({
      success: false,
      message:
        "A valid admin upload key is required.",
    });

    return;
  }

  next();
}