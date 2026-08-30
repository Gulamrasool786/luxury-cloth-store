import mongoose from "mongoose";

import Address from "../models/Address.js";

const VALID_LABELS = [
  "home",
  "work",
  "other",
];

/*
 * =====================================================
 * HELPERS
 * =====================================================
 */

function normalizeText(value) {
  return String(
    value || ""
  ).trim();
}

function normalizeLabel(value) {
  const label =
    normalizeText(
      value
    ).toLowerCase();

  return VALID_LABELS.includes(
    label
  )
    ? label
    : "home";
}

function isValidPhone(value) {
  if (
    !/^[0-9+\-()\s]+$/.test(
      value
    )
  ) {
    return false;
  }

  const digits =
    value.replace(
      /\D/g,
      ""
    );

  return (
    digits.length >= 7 &&
    digits.length <= 15
  );
}

function validateAddress(body) {
  const address = {
    label:
      normalizeLabel(
        body?.label
      ),

    fullName:
      normalizeText(
        body?.fullName
      ),

    phone:
      normalizeText(
        body?.phone
      ),

    addressLine1:
      normalizeText(
        body?.addressLine1
      ),

    addressLine2:
      normalizeText(
        body?.addressLine2
      ),

    landmark:
      normalizeText(
        body?.landmark
      ),

    city:
      normalizeText(
        body?.city
      ),

    state:
      normalizeText(
        body?.state
      ),

    postalCode:
      normalizeText(
        body?.postalCode
      ),

    country:
      normalizeText(
        body?.country
      ) || "India",

    isDefault:
      body?.isDefault ===
      true,
  };

  if (
    address.fullName.length <
    2
  ) {
    throw Object.assign(
      new Error(
        "Please provide the recipient's full name."
      ),
      {
        statusCode: 400,
      }
    );
  }

  if (
    !isValidPhone(
      address.phone
    )
  ) {
    throw Object.assign(
      new Error(
        "Please provide a valid phone number."
      ),
      {
        statusCode: 400,
      }
    );
  }

  if (
    !address.addressLine1
  ) {
    throw Object.assign(
      new Error(
        "Address line 1 is required."
      ),
      {
        statusCode: 400,
      }
    );
  }

  if (!address.city) {
    throw Object.assign(
      new Error(
        "City is required."
      ),
      {
        statusCode: 400,
      }
    );
  }

  if (!address.state) {
    throw Object.assign(
      new Error(
        "State is required."
      ),
      {
        statusCode: 400,
      }
    );
  }

  if (!address.postalCode) {
    throw Object.assign(
      new Error(
        "Postal code is required."
      ),
      {
        statusCode: 400,
      }
    );
  }

  if (
    !/^[A-Za-z0-9\-\s]{3,20}$/.test(
      address.postalCode
    )
  ) {
    throw Object.assign(
      new Error(
        "Please provide a valid postal code."
      ),
      {
        statusCode: 400,
      }
    );
  }

  return address;
}

/*
 * Ensures that when addresses exist,
 * at least one address is default.
 */

async function ensureDefaultAddress(
  userId
) {
  const existingDefault =
    await Address.exists({
      user:
        userId,

      isDefault:
        true,
    });

  if (existingDefault) {
    return;
  }

  const replacement =
    await Address.findOne({
      user:
        userId,
    }).sort({
      updatedAt: -1,
      createdAt: -1,
    });

  if (replacement) {
    replacement.isDefault =
      true;

    await replacement.save();
  }
}

/*
 * =====================================================
 * GET /api/account/addresses
 * =====================================================
 */

export async function getMyAddresses(
  request,
  response
) {
  try {
    const addresses =
      await Address.find({
        user:
          request.user._id,
      })
        .sort({
          isDefault: -1,
          updatedAt: -1,
        })
        .lean();

    return response
      .status(200)
      .json({
        success: true,

        data: {
          addresses,
        },
      });
  } catch (error) {
    console.error(
      "Get addresses error:",
      error
    );

    return response
      .status(500)
      .json({
        success: false,

        message:
          "Saved addresses could not be loaded.",
      });
  }
}

/*
 * =====================================================
 * POST /api/account/addresses
 * =====================================================
 */

export async function createAddress(
  request,
  response
) {
  try {
    const userId =
      request.user._id;

    const addressData =
      validateAddress(
        request.body
      );

    const existingCount =
      await Address.countDocuments({
        user:
          userId,
      });

    /*
     * First address becomes
     * default automatically.
     */

    if (
      existingCount === 0
    ) {
      addressData.isDefault =
        true;
    }

    if (
      addressData.isDefault
    ) {
      await Address.updateMany(
        {
          user:
            userId,

          isDefault:
            true,
        },
        {
          $set: {
            isDefault:
              false,
          },
        }
      );
    }

    const address =
      await Address.create({
        ...addressData,

        user:
          userId,
      });

    return response
      .status(201)
      .json({
        success: true,

        message:
          "Address saved successfully.",

        data: {
          address,
        },
      });
  } catch (error) {
    console.error(
      "Create address error:",
      error
    );

    return response
      .status(
        error?.statusCode ||
          500
      )
      .json({
        success: false,

        message:
          error?.message ||
          "Address could not be saved.",
      });
  }
}

/*
 * =====================================================
 * PATCH /api/account/addresses/:addressId
 * =====================================================
 */

export async function updateAddress(
  request,
  response
) {
  try {
    const {
      addressId,
    } =
      request.params;

    if (
      !mongoose.isValidObjectId(
        addressId
      )
    ) {
      return response
        .status(400)
        .json({
          success: false,

          message:
            "Invalid address ID.",
        });
    }

    const address =
      await Address.findOne({
        _id:
          addressId,

        user:
          request.user._id,
      });

    if (!address) {
      return response
        .status(404)
        .json({
          success: false,

          message:
            "Address could not be found.",
        });
    }

    const addressData =
      validateAddress(
        request.body
      );

    if (
      addressData.isDefault
    ) {
      await Address.updateMany(
        {
          user:
            request.user._id,

          _id: {
            $ne:
              address._id,
          },

          isDefault:
            true,
        },
        {
          $set: {
            isDefault:
              false,
          },
        }
      );
    }

    address.label =
      addressData.label;

    address.fullName =
      addressData.fullName;

    address.phone =
      addressData.phone;

    address.addressLine1 =
      addressData.addressLine1;

    address.addressLine2 =
      addressData.addressLine2;

    address.landmark =
      addressData.landmark;

    address.city =
      addressData.city;

    address.state =
      addressData.state;

    address.postalCode =
      addressData.postalCode;

    address.country =
      addressData.country;

    address.isDefault =
      addressData.isDefault;

    await address.save();

    await ensureDefaultAddress(
      request.user._id
    );

    const updatedAddress =
      await Address.findById(
        address._id
      ).lean();

    return response
      .status(200)
      .json({
        success: true,

        message:
          "Address updated successfully.",

        data: {
          address:
            updatedAddress,
        },
      });
  } catch (error) {
    console.error(
      "Update address error:",
      error
    );

    return response
      .status(
        error?.statusCode ||
          500
      )
      .json({
        success: false,

        message:
          error?.message ||
          "Address could not be updated.",
      });
  }
}

/*
 * =====================================================
 * PATCH /api/account/addresses/:addressId/default
 * =====================================================
 */

export async function setDefaultAddress(
  request,
  response
) {
  try {
    const {
      addressId,
    } =
      request.params;

    if (
      !mongoose.isValidObjectId(
        addressId
      )
    ) {
      return response
        .status(400)
        .json({
          success: false,

          message:
            "Invalid address ID.",
        });
    }

    const address =
      await Address.findOne({
        _id:
          addressId,

        user:
          request.user._id,
      });

    if (!address) {
      return response
        .status(404)
        .json({
          success: false,

          message:
            "Address could not be found.",
        });
    }

    await Address.updateMany(
      {
        user:
          request.user._id,

        _id: {
          $ne:
            address._id,
        },
      },
      {
        $set: {
          isDefault:
            false,
        },
      }
    );

    address.isDefault =
      true;

    await address.save();

    return response
      .status(200)
      .json({
        success: true,

        message:
          "Default address updated successfully.",

        data: {
          address,
        },
      });
  } catch (error) {
    console.error(
      "Set default address error:",
      error
    );

    return response
      .status(500)
      .json({
        success: false,

        message:
          "Default address could not be updated.",
      });
  }
}

/*
 * =====================================================
 * DELETE /api/account/addresses/:addressId
 * =====================================================
 */

export async function deleteAddress(
  request,
  response
) {
  try {
    const {
      addressId,
    } =
      request.params;

    if (
      !mongoose.isValidObjectId(
        addressId
      )
    ) {
      return response
        .status(400)
        .json({
          success: false,

          message:
            "Invalid address ID.",
        });
    }

    const address =
      await Address.findOne({
        _id:
          addressId,

        user:
          request.user._id,
      });

    if (!address) {
      return response
        .status(404)
        .json({
          success: false,

          message:
            "Address could not be found.",
        });
    }

    const wasDefault =
      address.isDefault;

    await address.deleteOne();

    if (wasDefault) {
      await ensureDefaultAddress(
        request.user._id
      );
    }

    return response
      .status(200)
      .json({
        success: true,

        message:
          "Address deleted successfully.",
      });
  } catch (error) {
    console.error(
      "Delete address error:",
      error
    );

    return response
      .status(500)
      .json({
        success: false,

        message:
          "Address could not be deleted.",
      });
  }
}