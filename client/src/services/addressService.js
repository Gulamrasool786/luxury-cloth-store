import api from "./api.js";

function getErrorMessage(
  error,
  fallback
) {
  return (
    error?.response
      ?.data?.message ||
    error?.message ||
    fallback
  );
}

export async function getMyAddresses() {
  try {
    const response =
      await api.get(
        "/account/addresses"
      );

    if (
      !response.data
        ?.success
    ) {
      throw new Error(
        response.data
          ?.message ||
          "Addresses could not be loaded."
      );
    }

    return (
      response.data
        ?.data?.addresses ||
      []
    );
  } catch (error) {
    throw new Error(
      getErrorMessage(
        error,
        "Addresses could not be loaded."
      )
    );
  }
}

export async function createAddress(
  addressData
) {
  try {
    const response =
      await api.post(
        "/account/addresses",
        addressData
      );

    if (
      !response.data
        ?.success
    ) {
      throw new Error(
        response.data
          ?.message ||
          "Address could not be saved."
      );
    }

    return {
      message:
        response.data
          ?.message,

      address:
        response.data
          ?.data?.address,
    };
  } catch (error) {
    throw new Error(
      getErrorMessage(
        error,
        "Address could not be saved."
      )
    );
  }
}

export async function updateAddress(
  addressId,
  addressData
) {
  try {
    const response =
      await api.patch(
        `/account/addresses/${encodeURIComponent(
          addressId
        )}`,
        addressData
      );

    if (
      !response.data
        ?.success
    ) {
      throw new Error(
        response.data
          ?.message ||
          "Address could not be updated."
      );
    }

    return {
      message:
        response.data
          ?.message,

      address:
        response.data
          ?.data?.address,
    };
  } catch (error) {
    throw new Error(
      getErrorMessage(
        error,
        "Address could not be updated."
      )
    );
  }
}

export async function setDefaultAddress(
  addressId
) {
  try {
    const response =
      await api.patch(
        `/account/addresses/${encodeURIComponent(
          addressId
        )}/default`
      );

    if (
      !response.data
        ?.success
    ) {
      throw new Error(
        response.data
          ?.message ||
          "Default address could not be changed."
      );
    }

    return response.data;
  } catch (error) {
    throw new Error(
      getErrorMessage(
        error,
        "Default address could not be changed."
      )
    );
  }
}

export async function deleteAddress(
  addressId
) {
  try {
    const response =
      await api.delete(
        `/account/addresses/${encodeURIComponent(
          addressId
        )}`
      );

    if (
      !response.data
        ?.success
    ) {
      throw new Error(
        response.data
          ?.message ||
          "Address could not be deleted."
      );
    }

    return response.data;
  } catch (error) {
    throw new Error(
      getErrorMessage(
        error,
        "Address could not be deleted."
      )
    );
  }
}