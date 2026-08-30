import multer from "multer";

const MAX_IMAGE_COUNT = 8;
const MAX_IMAGE_SIZE =
  8 * 1024 * 1024;

const allowedMimeTypes = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
]);

const storage = multer.memoryStorage();

const uploadProductImages = multer({
  storage,

  limits: {
    files: MAX_IMAGE_COUNT,
    fileSize: MAX_IMAGE_SIZE,

    // product and variants text fields
    fields: 10,

    // Total multipart sections
    parts: MAX_IMAGE_COUNT + 10,
  },

  fileFilter(
    request,
    file,
    callback
  ) {
    if (
      !allowedMimeTypes.has(
        file.mimetype
      )
    ) {
      callback(
        new Error(
          `Unsupported image type "${file.mimetype}". Only JPG, PNG and WebP images are allowed.`
        )
      );

      return;
    }

    callback(null, true);
  },
}).array(
  "images",
  MAX_IMAGE_COUNT
);

function getMulterErrorMessage(error) {
  switch (error.code) {
    case "LIMIT_FILE_SIZE":
      return "Each product image must be 8 MB or smaller.";

    case "LIMIT_FILE_COUNT":
      return "A maximum of 8 product images is allowed.";

    case "LIMIT_UNEXPECTED_FILE":
      return 'Unexpected upload field. Product images must use the field name "images".';

    case "LIMIT_PART_COUNT":
      return "Too many form sections were submitted.";

    case "LIMIT_FIELD_COUNT":
      return "Too many text fields were submitted.";

    case "LIMIT_FIELD_KEY":
      return "A submitted form field name is too long.";

    case "LIMIT_FIELD_VALUE":
      return "A submitted form field value is too large.";

    default:
      return (
        error.message ||
        "Product images could not be processed."
      );
  }
}

export function handleProductImageUpload(
  request,
  response,
  next
) {
  uploadProductImages(
    request,
    response,
    (error) => {
      if (!error) {
        console.log(
          "Multer upload diagnostic:",
          {
            contentType:
              request.headers[
                "content-type"
              ],

            bodyFields:
              Object.keys(
                request.body || {}
              ),

            fileCount:
              request.files?.length ||
              0,

            files:
              request.files?.map(
                (file) => ({
                  fieldname:
                    file.fieldname,

                  originalname:
                    file.originalname,

                  mimetype:
                    file.mimetype,

                  sizeMB: Number(
                    (
                      file.size /
                      (1024 * 1024)
                    ).toFixed(2)
                  ),
                })
              ) || [],
          }
        );

        next();
        return;
      }

      if (
        error instanceof
        multer.MulterError
      ) {
        return response
          .status(400)
          .json({
            success: false,

            message:
              getMulterErrorMessage(
                error
              ),
          });
      }

      return response
        .status(400)
        .json({
          success: false,

          message:
            error.message ||
            "Product images could not be processed.",
        });
    }
  );
}