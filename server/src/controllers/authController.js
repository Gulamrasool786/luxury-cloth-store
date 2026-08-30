import jwt from "jsonwebtoken";

import User from "../models/User.js";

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

function normalizeEmail(value) {
  return normalizeText(
    value
  ).toLowerCase();
}

function normalizePhone(value) {
  return normalizeText(
    value
  );
}

function isValidEmail(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(
    value
  );
}

function isValidPhone(value) {
  if (!value) {
    return true;
  }

  if (
    value.length > 25
  ) {
    return false;
  }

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

/*
 * =====================================================
 * PASSWORD VALIDATION
 * =====================================================
 */

function getPasswordValidationError(
  password
) {
  if (
    password.length < 8
  ) {
    return "Password must contain at least 8 characters.";
  }

  if (
    password.length > 128
  ) {
    return "Password cannot exceed 128 characters.";
  }

  if (
    !/[a-z]/.test(
      password
    )
  ) {
    return "Password must contain at least one lowercase letter.";
  }

  if (
    !/[A-Z]/.test(
      password
    )
  ) {
    return "Password must contain at least one uppercase letter.";
  }

  if (
    !/[0-9]/.test(
      password
    )
  ) {
    return "Password must contain at least one number.";
  }

  if (
    !/[^A-Za-z0-9]/.test(
      password
    )
  ) {
    return "Password must contain at least one special character.";
  }

  return "";
}

/*
 * =====================================================
 * TOKEN
 * =====================================================
 */

function createToken(user) {
  if (
    !process.env
      .JWT_SECRET
  ) {
    throw new Error(
      "JWT_SECRET is missing from the server environment."
    );
  }

  return jwt.sign(
    {
      userId:
        String(
          user._id
        ),

      email:
        user.email,

      role:
        user.role,
    },

    process.env
      .JWT_SECRET,

    {
      expiresIn:
        process.env
          .JWT_EXPIRES_IN ||
        "7d",
    }
  );
}

/*
 * =====================================================
 * SERIALIZE USER
 * =====================================================
 */

function serializeUser(user) {
  return {
    _id:
      user._id,

    name:
      user.name,

    email:
      user.email,

    phone:
      user.phone || "",

    role:
      user.role,

    isActive:
      user.isActive,

    isEmailVerified:
      user.isEmailVerified,

    lastLoginAt:
      user.lastLoginAt,

    passwordChangedAt:
      user.passwordChangedAt,

    createdAt:
      user.createdAt,

    updatedAt:
      user.updatedAt,
  };
}

/*
 * =====================================================
 * REGISTER
 * POST /api/auth/register
 * =====================================================
 */

export async function register(
  request,
  response
) {
  try {
    const name =
      normalizeText(
        request.body?.name
      );

    const email =
      normalizeEmail(
        request.body?.email
      );

    const password =
      String(
        request.body
          ?.password ||
          ""
      );

    if (
      !name ||
      !email ||
      !password
    ) {
      return response
        .status(400)
        .json({
          success: false,

          message:
            "Name, email and password are required.",
        });
    }

    if (
      name.length < 2 ||
      name.length > 80
    ) {
      return response
        .status(400)
        .json({
          success: false,

          message:
            "Name must contain between 2 and 80 characters.",
        });
    }

    if (
      !isValidEmail(
        email
      )
    ) {
      return response
        .status(400)
        .json({
          success: false,

          message:
            "Please provide a valid email address.",
        });
    }

  const passwordValidatedtionError =
  getPasswordValidationError(
    password
  );
  if(
    passwordValidatedtionError
  ){
    return response
    .status(400)
    .json({
      success:false,
      message:
      passwordValidatedtionError,
    });
  }

    const existingUser =
      await User.findOne({
        email,
      });

    if (existingUser) {
      return response
        .status(409)
        .json({
          success: false,

          message:
            "An account already exists with this email address.",
        });
    }

    const user =
      await User.create({
        name,
        email,
        password,

        role:
          "customer",
      });

    const token =
      createToken(
        user
      );

    return response
      .status(201)
      .json({
        success: true,

        message:
          "Account created successfully.",

        data: {
          user:
            serializeUser(
              user
            ),

          token,
        },
      });
  } catch (error) {
    console.error(
      "Register error:",
      error
    );

    if (
      error?.code ===
      11000
    ) {
      return response
        .status(409)
        .json({
          success: false,

          message:
            "An account already exists with this email address.",
        });
    }

    if (
      error?.name ===
      "ValidationError"
    ) {
      const firstError =
        Object.values(
          error.errors ||
            {}
        )[0];

      return response
        .status(400)
        .json({
          success: false,

          message:
            firstError
              ?.message ||
            "Account information is invalid.",
        });
    }

    return response
      .status(500)
      .json({
        success: false,

        message:
          error?.message ||
          "The account could not be created.",
      });
  }
}

/*
 * =====================================================
 * LOGIN
 * POST /api/auth/login
 * =====================================================
 */

export async function login(
  request,
  response
) {
  try {
    const email =
      normalizeEmail(
        request.body?.email
      );

    const password =
      String(
        request.body
          ?.password ||
          ""
      );

    if (
      !email ||
      !password
    ) {
      return response
        .status(400)
        .json({
          success: false,

          message:
            "Email and password are required.",
        });
    }

    const user =
      await User.findOne({
        email,
      }).select(
        "+password"
      );

    if (!user) {
      return response
        .status(401)
        .json({
          success: false,

          message:
            "Email or password is incorrect.",
        });
    }

    if (
      user.isActive ===
      false
    ) {
      return response
        .status(403)
        .json({
          success: false,

          message:
            "This account has been deactivated.",
        });
    }

    const passwordMatches =
      await user.comparePassword(
        password
      );

    if (
      !passwordMatches
    ) {
      return response
        .status(401)
        .json({
          success: false,

          message:
            "Email or password is incorrect.",
        });
    }

    user.lastLoginAt =
      new Date();

    await user.save({
      validateBeforeSave:
        false,
    });

    const token =
      createToken(
        user
      );

    return response
      .status(200)
      .json({
        success: true,

        message:
          "Signed in successfully.",

        data: {
          user:
            serializeUser(
              user
            ),

          token,
        },
      });
  } catch (error) {
    console.error(
      "Login error:",
      error
    );

    return response
      .status(500)
      .json({
        success: false,

        message:
          "The sign-in request could not be completed.",
      });
  }
}

/*
 * =====================================================
 * GET CURRENT USER
 * GET /api/auth/me
 * =====================================================
 */

export async function getCurrentUser(
  request,
  response
) {
  return response
    .status(200)
    .json({
      success: true,

      data: {
        user:
          serializeUser(
            request.user
          ),
      },
    });
}

/*
 * =====================================================
 * UPDATE PROFILE
 * PATCH /api/auth/me
 * =====================================================
 */

export async function updateCurrentUser(
  request,
  response
) {
  try {
    const body =
      request.body ||
      {};

    const protectedFields = [
      "email",
      "role",
      "password",
      "isActive",
      "isEmailVerified",
    ];

    const attemptedProtectedField =
      protectedFields.find(
        (field) =>
          Object.prototype
            .hasOwnProperty.call(
              body,
              field
            )
      );

    if (
      attemptedProtectedField
    ) {
      return response
        .status(400)
        .json({
          success: false,

          message:
            `"${attemptedProtectedField}" cannot be changed through the profile endpoint.`,
        });
    }

    const name =
      normalizeText(
        body.name
      );

    const phone =
      normalizePhone(
        body.phone
      );

    if (
      name.length < 2 ||
      name.length > 80
    ) {
      return response
        .status(400)
        .json({
          success: false,

          message:
            "Name must contain between 2 and 80 characters.",
        });
    }

    if (
      !isValidPhone(
        phone
      )
    ) {
      return response
        .status(400)
        .json({
          success: false,

          message:
            "Please provide a valid phone number.",
        });
    }

    const user =
      request.user;

    user.name =
      name;

    user.phone =
      phone;

    await user.save();

    return response
      .status(200)
      .json({
        success: true,

        message:
          "Profile updated successfully.",

        data: {
          user:
            serializeUser(
              user
            ),
        },
      });
  } catch (error) {
    console.error(
      "Update profile error:",
      error
    );

    if (
      error?.name ===
      "ValidationError"
    ) {
      const firstError =
        Object.values(
          error.errors ||
            {}
        )[0];

      return response
        .status(400)
        .json({
          success: false,

          message:
            firstError
              ?.message ||
            "Profile information is invalid.",
        });
    }

    return response
      .status(500)
      .json({
        success: false,

        message:
          "Your profile could not be updated.",
      });
  }
}

/*
 * =====================================================
 * CHANGE PASSWORD
 * PATCH /api/auth/password
 * =====================================================
 */

export async function changePassword(
  request,
  response
) {
  try {
    const currentPassword =
      String(
        request.body
          ?.currentPassword ||
          ""
      );

    const newPassword =
      String(
        request.body
          ?.newPassword ||
          ""
      );

    const confirmPassword =
      String(
        request.body
          ?.confirmPassword ||
          ""
      );

    /*
     * -----------------------------------------------
     * REQUIRED
     * -----------------------------------------------
     */

    if (
      !currentPassword ||
      !newPassword ||
      !confirmPassword
    ) {
      return response
        .status(400)
        .json({
          success: false,

          message:
            "Current password, new password and password confirmation are required.",
        });
    }

    /*
     * -----------------------------------------------
     * NEW PASSWORD CONFIRMATION
     * -----------------------------------------------
     */

    if (
      newPassword !==
      confirmPassword
    ) {
      return response
        .status(400)
        .json({
          success: false,

          message:
            "New password and confirmation do not match.",
        });
    }

    /*
     * -----------------------------------------------
     * STRENGTH
     * -----------------------------------------------
     */

    const validationError =
      getPasswordValidationError(
        newPassword
      );

    if (
      validationError
    ) {
      return response
        .status(400)
        .json({
          success: false,

          message:
            validationError,
        });
    }

    /*
     * -----------------------------------------------
     * LOAD PASSWORD
     * -----------------------------------------------
     *
     * request.user does not contain password,
     * because password uses select:false.
     */

    const user =
      await User.findById(
        request.user._id
      ).select(
        "+password"
      );

    if (!user) {
      return response
        .status(404)
        .json({
          success: false,

          message:
            "Your account could not be found.",
        });
    }

    if (
      user.isActive ===
      false
    ) {
      return response
        .status(403)
        .json({
          success: false,

          message:
            "This account has been deactivated.",
        });
    }

    /*
     * -----------------------------------------------
     * VERIFY CURRENT PASSWORD
     * -----------------------------------------------
     */

    const currentPasswordMatches =
      await user.comparePassword(
        currentPassword
      );

    if (
      !currentPasswordMatches
    ) {
      return response
        .status(401)
        .json({
          success: false,

          message:
            "Your current password is incorrect.",
        });
    }

    /*
     * -----------------------------------------------
     * PREVENT SAME PASSWORD
     * -----------------------------------------------
     */

    const sameAsCurrent =
      await user.comparePassword(
        newPassword
      );

    if (sameAsCurrent) {
      return response
        .status(400)
        .json({
          success: false,

          message:
            "Your new password must be different from your current password.",
        });
    }

    /*
     * -----------------------------------------------
     * SAVE
     * -----------------------------------------------
     *
     * User pre-save middleware will:
     *
     * bcrypt.hash()
     * passwordChangedAt = new Date(...)
     */

    user.password =
      newPassword;

    await user.save();

    /*
     * -----------------------------------------------
     * NEW TOKEN
     * -----------------------------------------------
     *
     * All older tokens now fail protect()
     * because their iat is older than
     * passwordChangedAt.
     *
     * Current browser gets this fresh token.
     */

    const token =
      createToken(
        user
      );

    return response
      .status(200)
      .json({
        success: true,

        message:
          "Password changed successfully.",

        data: {
          user:
            serializeUser(
              user
            ),

          token,
        },
      });
  } catch (error) {
    console.error(
      "Change password error:",
      error
    );

    if (
      error?.name ===
      "ValidationError"
    ) {
      const firstError =
        Object.values(
          error.errors ||
            {}
        )[0];

      return response
        .status(400)
        .json({
          success: false,

          message:
            firstError
              ?.message ||
            "The new password is invalid.",
        });
    }

    return response
      .status(500)
      .json({
        success: false,

        message:
          "Your password could not be changed.",
      });
  }
}