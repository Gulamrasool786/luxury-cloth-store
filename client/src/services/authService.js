import api from "./api.js";

/*
 * =====================================================
 * ERROR HELPER
 * =====================================================
 */

function getErrorMessage(
  error,
  fallbackMessage
) {
  return (
    error?.response
      ?.data?.message ||
    error?.message ||
    fallbackMessage
  );
}

/*
 * =====================================================
 * REGISTER
 * =====================================================
 */

export async function registerUser(
  registrationData
) {
  try {
    const response =
      await api.post(
        "/auth/register",
        registrationData
      );

    if (
      !response.data
        ?.success
    ) {
      throw new Error(
        response.data
          ?.message ||
          "The account could not be created."
      );
    }

    return (
      response.data
        ?.data || {}
    );
  } catch (error) {
    throw new Error(
      getErrorMessage(
        error,
        "The account could not be created."
      )
    );
  }
}

/*
 * =====================================================
 * LOGIN
 * =====================================================
 */

export async function loginUser(
  loginData
) {
  try {
    const response =
      await api.post(
        "/auth/login",
        loginData
      );

    if (
      !response.data
        ?.success
    ) {
      throw new Error(
        response.data
          ?.message ||
          "Sign in failed."
      );
    }

    return (
      response.data
        ?.data || {}
    );
  } catch (error) {
    throw new Error(
      getErrorMessage(
        error,
        "Sign in failed."
      )
    );
  }
}

/*
 * =====================================================
 * CURRENT USER
 * =====================================================
 */

export async function getCurrentUser() {
  try {
    const response =
      await api.get(
        "/auth/me"
      );

    if (
      !response.data
        ?.success
    ) {
      throw new Error(
        response.data
          ?.message ||
          "Account information could not be loaded."
      );
    }

    return (
      response.data
        ?.data || {}
    );
  } catch (error) {
    throw new Error(
      getErrorMessage(
        error,
        "Account information could not be loaded."
      )
    );
  }
}

/*
 * =====================================================
 * UPDATE PROFILE
 * =====================================================
 */

export async function updateCurrentUser(
  profileData
) {
  try {
    const response =
      await api.patch(
        "/auth/me",
        {
          name:
            profileData
              ?.name,

          phone:
            profileData
              ?.phone,
        }
      );

    if (
      !response.data
        ?.success
    ) {
      throw new Error(
        response.data
          ?.message ||
          "Your profile could not be updated."
      );
    }

    return {
      message:
        response.data
          ?.message ||
        "Profile updated successfully.",

      user:
        response.data
          ?.data?.user ||
        null,
    };
  } catch (error) {
    throw new Error(
      getErrorMessage(
        error,
        "Your profile could not be updated."
      )
    );
  }
}

/*
 * =====================================================
 * CHANGE PASSWORD
 * =====================================================
 */

export async function changeCurrentPassword({
  currentPassword,
  newPassword,
  confirmPassword,
}) {
  try {
    const response =
      await api.patch(
        "/auth/password",
        {
          currentPassword,
          newPassword,
          confirmPassword,
        }
      );

    if (
      !response.data
        ?.success
    ) {
      throw new Error(
        response.data
          ?.message ||
          "Password could not be changed."
      );
    }

    return {
      message:
        response.data
          ?.message ||
        "Password changed successfully.",

      user:
        response.data
          ?.data?.user ||
        null,

      token:
        response.data
          ?.data?.token ||
        "",
    };
  } catch (error) {
    throw new Error(
      getErrorMessage(
        error,
        "Password could not be changed."
      )
    );
  }
}