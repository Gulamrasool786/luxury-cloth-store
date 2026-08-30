import jwt from "jsonwebtoken";
import mongoose from "mongoose";

import User from "../models/User.js";

/*
 * =====================================================
 * BEARER TOKEN
 * =====================================================
 */

function getBearerToken(
  request
) {
  const authorization =
    String(
      request.headers
        ?.authorization ||
        ""
    ).trim();

  const bearerMatch =
    authorization.match(
      /^Bearer\s+(.+)$/i
    );

  if (!bearerMatch) {
    return "";
  }

  return String(
    bearerMatch[1] || ""
  ).trim();
}

/*
 * =====================================================
 * VERIFY JWT
 * =====================================================
 */

function verifyToken(token) {
  if (
    !process.env
      .JWT_SECRET
  ) {
    const error =
      new Error(
        "JWT_SECRET is missing from the .env file."
      );

    error.statusCode =
      500;

    throw error;
  }

  return jwt.verify(
    token,
    process.env
      .JWT_SECRET
  );
}

/*
 * =====================================================
 * USER ID FROM TOKEN
 * =====================================================
 */

function getUserId(
  decodedToken
) {
  return String(
    decodedToken
      ?.userId ||
      decodedToken?.id ||
      decodedToken?._id ||
      decodedToken?.sub ||
      ""
  ).trim();
}

/*
 * =====================================================
 * LOAD ACTIVE USER
 * =====================================================
 */

async function findActiveUser(
  userId
) {
  if (
    !mongoose.isValidObjectId(
      userId
    )
  ) {
    return null;
  }

  return User.findOne({
    _id:
      userId,

    isActive: {
      $ne: false,
    },
  }).select(
    "-password -passwordHash"
  );
}

/*
 * =====================================================
 * AUTH ERROR
 * =====================================================
 */

function getAuthenticationError(
  error
) {
  if (
    error?.statusCode ===
    500
  ) {
    return {
      statusCode: 500,

      message:
        error.message,
    };
  }

  if (
    error?.name ===
    "TokenExpiredError"
  ) {
    return {
      statusCode: 401,

      message:
        "Your session has expired. Please sign in again.",
    };
  }

  if (
    error?.name ===
    "JsonWebTokenError"
  ) {
    return {
      statusCode: 401,

      message:
        "Your authentication token is invalid. Please sign in again.",
    };
  }

  if (
    error?.name ===
    "NotBeforeError"
  ) {
    return {
      statusCode: 401,

      message:
        "Your authentication token is not active yet.",
    };
  }

  return {
    statusCode: 401,

    message:
      error?.message ||
      "Authentication failed. Please sign in again.",
  };
}

/*
 * =====================================================
 * PASSWORD CHANGE CHECK
 * =====================================================
 */

function tokenIssuedBeforePasswordChange(
  user,
  decodedToken
) {
  if (
    !user ||
    !decodedToken?.iat ||
    typeof user
      .changedPasswordAfter !==
      "function"
  ) {
    return false;
  }

  return user
    .changedPasswordAfter(
      decodedToken.iat
    );
}

/*
 * =====================================================
 * PROTECT
 * =====================================================
 */

export async function protect(
  request,
  response,
  next
) {
  try {
    const token =
      getBearerToken(
        request
      );

    if (!token) {
      return response
        .status(401)
        .json({
          success: false,

          message:
            "Please sign in to continue.",
        });
    }

    const decodedToken =
      verifyToken(
        token
      );

    const userId =
      getUserId(
        decodedToken
      );

    if (!userId) {
      return response
        .status(401)
        .json({
          success: false,

          message:
            "Your authentication token does not contain a valid user ID.",
        });
    }

    const user =
      await findActiveUser(
        userId
      );

    if (!user) {
      return response
        .status(401)
        .json({
          success: false,

          message:
            "The account connected to this session does not exist or has been disabled.",
        });
    }

    /*
     * =================================================
     * PASSWORD CHANGED AFTER JWT WAS ISSUED
     * =================================================
     *
     * This invalidates older sessions after
     * the customer changes their password.
     */

    if (
      tokenIssuedBeforePasswordChange(
        user,
        decodedToken
      )
    ) {
      return response
        .status(401)
        .json({
          success: false,

          code:
            "PASSWORD_CHANGED",

          message:
            "Your password was changed after this session was created. Please sign in again.",
        });
    }

    /*
     * Use latest MongoDB user.
     */

    request.user =
      user;

    request.auth = {
      token,

      decodedToken,

      userId:
        String(
          user._id
        ),
    };

    return next();
  } catch (error) {
    const authError =
      getAuthenticationError(
        error
      );

    console.error(
      "Authentication failed:",
      {
        name:
          error?.name,

        message:
          error?.message,

        path:
          request.originalUrl,

        method:
          request.method,
      }
    );

    return response
      .status(
        authError.statusCode
      )
      .json({
        success: false,

        message:
          authError.message,
      });
  }
}

/*
 * =====================================================
 * OPTIONAL AUTH
 * =====================================================
 */

export async function optionalAuth(
  request,
  response,
  next
) {
  try {
    const token =
      getBearerToken(
        request
      );

    if (!token) {
      request.user =
        null;

      request.auth =
        null;

      return next();
    }

    const decodedToken =
      verifyToken(
        token
      );

    const userId =
      getUserId(
        decodedToken
      );

    if (!userId) {
      request.user =
        null;

      request.auth =
        null;

      return next();
    }

    const user =
      await findActiveUser(
        userId
      );

    /*
     * An old JWT after password change
     * should behave like a guest token
     * on optional routes.
     */

    if (
      user &&
      tokenIssuedBeforePasswordChange(
        user,
        decodedToken
      )
    ) {
      request.user =
        null;

      request.auth =
        null;

      return next();
    }

    request.user =
      user || null;

    request.auth =
      user
        ? {
            token,

            decodedToken,

            userId:
              String(
                user._id
              ),
          }
        : null;

    return next();
  } catch (error) {
    console.warn(
      "Optional authentication ignored:",
      {
        name:
          error?.name,

        message:
          error?.message,

        path:
          request.originalUrl,
      }
    );

    request.user =
      null;

    request.auth =
      null;

    return next();
  }
}

/*
 * =====================================================
 * ROLE AUTHORIZATION
 * =====================================================
 */

export function authorizeRoles(
  ...allowedRoles
) {
  const normalizedAllowedRoles =
    allowedRoles
      .map((role) =>
        String(
          role || ""
        )
          .trim()
          .toLowerCase()
      )
      .filter(Boolean);

  return function roleMiddleware(
    request,
    response,
    next
  ) {
    if (!request.user) {
      return response
        .status(401)
        .json({
          success: false,

          message:
            "Please sign in to continue.",
        });
    }

    if (
      normalizedAllowedRoles
        .length === 0
    ) {
      console.error(
        "Authorization configuration error:",
        {
          path:
            request.originalUrl,

          method:
            request.method,

          message:
            "No allowed roles were provided.",
        }
      );

      return response
        .status(500)
        .json({
          success: false,

          message:
            "Authorization is not configured correctly for this route.",
        });
    }

    const currentRole =
      String(
        request.user
          .role ||
          ""
      )
        .trim()
        .toLowerCase();

    const hasPermission =
      normalizedAllowedRoles
        .includes(
          currentRole
        );

    console.log(
      "Role authorization check:",
      {
        email:
          request.user
            .email,

        userId:
          String(
            request.user
              ._id
          ),

        currentRole:
          currentRole ||
          "missing",

        allowedRoles:
          normalizedAllowedRoles,

        authorized:
          hasPermission,

        path:
          request.originalUrl,

        method:
          request.method,
      }
    );

    if (!currentRole) {
      return response
        .status(403)
        .json({
          success: false,

          message:
            "Your account does not have an assigned role.",
        });
    }

    if (
      !hasPermission
    ) {
      console.warn(
        "Authorization denied:",
        {
          email:
            request.user
              .email,

          userId:
            String(
              request.user
                ._id
            ),

          currentRole,

          allowedRoles:
            normalizedAllowedRoles,

          path:
            request.originalUrl,

          method:
            request.method,
        }
      );

      return response
        .status(403)
        .json({
          success: false,

          message:
            "You do not have permission to access this resource.",
        });
    }

    return next();
  };
}