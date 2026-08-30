import {
  BadgeCheck,
  BriefcaseBusiness,
  CircleAlert,
  Home,
  LoaderCircle,
  MapPin,
  Pencil,
  Plus,
  Save,
  Trash2,
  X,
} from "lucide-react";

import {
  useCallback,
  useEffect,
  useState,
} from "react";

import {
  Link,
} from "react-router-dom";

import {
  createAddress,
  deleteAddress,
  getMyAddresses,
  setDefaultAddress,
  updateAddress,
} from "../services/addressService.js";

import useAuthStore from "../store/authStore.js";

const emptyForm = {
  label: "home",
  fullName: "",
  phone: "",
  addressLine1: "",
  addressLine2: "",
  landmark: "",
  city: "",
  state: "",
  postalCode: "",
  country: "India",
  isDefault: false,
};

function getLabelIcon(
  label
) {
  if (
    label === "work"
  ) {
    return BriefcaseBusiness;
  }

  return Home;
}

function AddressBook() {
  const user =
    useAuthStore(
      (state) =>
        state.user
    );

  const [
    addresses,
    setAddresses,
  ] = useState([]);

  const [
    loading,
    setLoading,
  ] = useState(true);

  const [
    error,
    setError,
  ] = useState("");

  const [
    message,
    setMessage,
  ] = useState("");

  const [
    form,
    setForm,
  ] = useState({
    ...emptyForm,

    fullName:
      user?.name ||
      "",

    phone:
      user?.phone ||
      "",
  });

  const [
    editingId,
    setEditingId,
  ] = useState("");

  const [
    formOpen,
    setFormOpen,
  ] = useState(false);

  const [
    saving,
    setSaving,
  ] = useState(false);

  const [
    actionId,
    setActionId,
  ] = useState("");

  /*
   * ===================================================
   * LOAD
   * ===================================================
   */

  const loadAddresses =
    useCallback(
      async () => {
        setLoading(
          true
        );

        setError("");

        try {
          const result =
            await getMyAddresses();

          setAddresses(
            Array.isArray(
              result
            )
              ? result
              : []
          );
        } catch (error) {
          setError(
            error?.message ||
              "Addresses could not be loaded."
          );
        } finally {
          setLoading(
            false
          );
        }
      },
      []
    );

  useEffect(() => {
    loadAddresses();
  }, [
    loadAddresses,
  ]);

  /*
   * ===================================================
   * FORM
   * ===================================================
   */

  function handleChange(
    event
  ) {
    const {
      name,
      value,
      type,
      checked,
    } =
      event.target;

    setForm(
      (current) => ({
        ...current,

        [name]:
          type ===
          "checkbox"
            ? checked
            : value,
      })
    );

    setError("");
    setMessage("");
  }

  function openNewAddress() {
    setEditingId("");

    setForm({
      ...emptyForm,

      fullName:
        user?.name ||
        "",

      phone:
        user?.phone ||
        "",

      isDefault:
        addresses.length ===
        0,
    });

    setError("");
    setMessage("");

    setFormOpen(true);
  }

  function openEditAddress(
    address
  ) {
    setEditingId(
      address._id
    );

    setForm({
      label:
        address.label ||
        "home",

      fullName:
        address.fullName ||
        "",

      phone:
        address.phone ||
        "",

      addressLine1:
        address.addressLine1 ||
        "",

      addressLine2:
        address.addressLine2 ||
        "",

      landmark:
        address.landmark ||
        "",

      city:
        address.city ||
        "",

      state:
        address.state ||
        "",

      postalCode:
        address.postalCode ||
        "",

      country:
        address.country ||
        "India",

      isDefault:
        Boolean(
          address.isDefault
        ),
    });

    setError("");
    setMessage("");

    setFormOpen(true);
  }

  function closeForm() {
    if (saving) {
      return;
    }

    setEditingId("");
    setFormOpen(false);

    setForm({
      ...emptyForm,

      fullName:
        user?.name ||
        "",

      phone:
        user?.phone ||
        "",
    });
  }

  /*
   * ===================================================
   * SAVE
   * ===================================================
   */

  async function handleSubmit(
    event
  ) {
    event.preventDefault();

    if (saving) {
      return;
    }

    const payload = {
      ...form,

      fullName:
        form.fullName.trim(),

      phone:
        form.phone.trim(),

      addressLine1:
        form.addressLine1.trim(),

      addressLine2:
        form.addressLine2.trim(),

      landmark:
        form.landmark.trim(),

      city:
        form.city.trim(),

      state:
        form.state.trim(),

      postalCode:
        form.postalCode.trim(),

      country:
        form.country.trim() ||
        "India",
    };

    if (
      payload.fullName.length <
      2
    ) {
      setError(
        "Please enter the recipient's full name."
      );

      return;
    }

    if (
      !payload.phone
    ) {
      setError(
        "Phone number is required."
      );

      return;
    }

    if (
      !payload.addressLine1 ||
      !payload.city ||
      !payload.state ||
      !payload.postalCode
    ) {
      setError(
        "Address, city, state and postal code are required."
      );

      return;
    }

    setSaving(true);
    setError("");
    setMessage("");

    try {
      const result =
        editingId
          ? await updateAddress(
              editingId,
              payload
            )
          : await createAddress(
              payload
            );

      setMessage(
        result?.message ||
          (editingId
            ? "Address updated successfully."
            : "Address saved successfully.")
      );

      setFormOpen(false);
      setEditingId("");

      await loadAddresses();
    } catch (error) {
      setError(
        error?.message ||
          "Address could not be saved."
      );
    } finally {
      setSaving(false);
    }
  }

  /*
   * ===================================================
   * DEFAULT
   * ===================================================
   */

  async function handleDefault(
    address
  ) {
    if (
      !address?._id ||
      address.isDefault ||
      actionId
    ) {
      return;
    }

    setActionId(
      address._id
    );

    setError("");
    setMessage("");

    try {
      const result =
        await setDefaultAddress(
          address._id
        );

      setMessage(
        result?.message ||
          "Default address updated."
      );

      await loadAddresses();
    } catch (error) {
      setError(
        error?.message ||
          "Default address could not be changed."
      );
    } finally {
      setActionId("");
    }
  }

  /*
   * ===================================================
   * DELETE
   * ===================================================
   */

  async function handleDelete(
    address
  ) {
    if (
      !address?._id ||
      actionId
    ) {
      return;
    }

    const confirmed =
      window.confirm(
        "Delete this saved address?"
      );

    if (!confirmed) {
      return;
    }

    setActionId(
      address._id
    );

    setError("");
    setMessage("");

    try {
      const result =
        await deleteAddress(
          address._id
        );

      setMessage(
        result?.message ||
          "Address deleted successfully."
      );

      await loadAddresses();
    } catch (error) {
      setError(
        error?.message ||
          "Address could not be deleted."
      );
    } finally {
      setActionId("");
    }
  }

  return (
    <main className="min-h-screen bg-stone-50 px-5 py-12 sm:py-14">
      <div className="mx-auto max-w-5xl">
        {/* HEADER */}

        <header className="flex flex-col justify-between gap-6 border-b border-neutral-200 pb-8 sm:flex-row sm:items-end">
          <div>
            <Link
              to="/account"
              className="text-sm font-semibold text-amber-700"
            >
              ← Back to account
            </Link>

            <p className="mt-6 text-xs font-semibold tracking-[0.3em] text-amber-700">
              CUSTOMER ACCOUNT
            </p>

            <h1 className="mt-3 font-serif text-4xl text-neutral-950 sm:text-5xl">
              Saved Addresses
            </h1>

            <p className="mt-4 max-w-2xl leading-7 text-neutral-600">
              Save delivery addresses for faster checkout while keeping each order's historical shipping address unchanged.
            </p>
          </div>

          <button
            type="button"
            onClick={
              openNewAddress
            }
            className="inline-flex items-center justify-center gap-2 bg-neutral-950 px-5 py-3 text-sm font-semibold text-white transition hover:bg-amber-800"
          >
            <Plus
              size={18}
            />

            Add address
          </button>
        </header>

        {/* MESSAGES */}

        {message && (
          <div className="mt-7 flex items-start gap-3 border border-emerald-200 bg-emerald-50 p-5 text-emerald-800">
            <BadgeCheck
              size={20}
            />

            <p>
              {message}
            </p>
          </div>
        )}

        {error && (
          <div className="mt-7 flex items-start gap-3 border border-red-200 bg-red-50 p-5 text-red-700">
            <CircleAlert
              size={20}
            />

            <p>
              {error}
            </p>
          </div>
        )}

        {/* FORM */}

        {formOpen && (
          <section className="mt-8 border border-neutral-200 bg-white p-6 sm:p-8">
            <div className="flex items-center justify-between border-b border-neutral-200 pb-5">
              <div>
                <p className="text-xs font-semibold tracking-wider text-amber-700">
                  {editingId
                    ? "EDIT ADDRESS"
                    : "NEW ADDRESS"}
                </p>

                <h2 className="mt-2 font-serif text-2xl">
                  {editingId
                    ? "Update delivery address"
                    : "Add delivery address"}
                </h2>
              </div>

              <button
                type="button"
                onClick={
                  closeForm
                }
                disabled={
                  saving
                }
                aria-label="Close address form"
              >
                <X />
              </button>
            </div>

            <form
              onSubmit={
                handleSubmit
              }
              className="mt-7 grid gap-5 sm:grid-cols-2"
            >
              <label className="block">
                <span className="text-sm font-semibold">
                  Address label
                </span>

                <select
                  name="label"
                  value={
                    form.label
                  }
                  onChange={
                    handleChange
                  }
                  className="mt-2 h-12 w-full border border-neutral-300 px-4 outline-none focus:border-neutral-950"
                >
                  <option value="home">
                    Home
                  </option>

                  <option value="work">
                    Work
                  </option>

                  <option value="other">
                    Other
                  </option>
                </select>
              </label>

              <label>
                <span className="text-sm font-semibold">
                  Full name
                </span>

                <input
                  name="fullName"
                  value={
                    form.fullName
                  }
                  onChange={
                    handleChange
                  }
                  maxLength={80}
                  className="mt-2 h-12 w-full border border-neutral-300 px-4 outline-none focus:border-neutral-950"
                />
              </label>

              <label>
                <span className="text-sm font-semibold">
                  Phone
                </span>

                <input
                  type="tel"
                  name="phone"
                  value={
                    form.phone
                  }
                  onChange={
                    handleChange
                  }
                  maxLength={25}
                  className="mt-2 h-12 w-full border border-neutral-300 px-4 outline-none focus:border-neutral-950"
                />
              </label>

              <label>
                <span className="text-sm font-semibold">
                  Country
                </span>

                <input
                  name="country"
                  value={
                    form.country
                  }
                  onChange={
                    handleChange
                  }
                  maxLength={80}
                  className="mt-2 h-12 w-full border border-neutral-300 px-4 outline-none focus:border-neutral-950"
                />
              </label>

              <label className="sm:col-span-2">
                <span className="text-sm font-semibold">
                  Address line 1
                </span>

                <input
                  name="addressLine1"
                  value={
                    form.addressLine1
                  }
                  onChange={
                    handleChange
                  }
                  maxLength={180}
                  className="mt-2 h-12 w-full border border-neutral-300 px-4 outline-none focus:border-neutral-950"
                />
              </label>

              <label className="sm:col-span-2">
                <span className="text-sm font-semibold">
                  Address line 2
                </span>

                <input
                  name="addressLine2"
                  value={
                    form.addressLine2
                  }
                  onChange={
                    handleChange
                  }
                  maxLength={180}
                  placeholder="Apartment, floor, building — optional"
                  className="mt-2 h-12 w-full border border-neutral-300 px-4 outline-none focus:border-neutral-950"
                />
              </label>

              <label className="sm:col-span-2">
                <span className="text-sm font-semibold">
                  Landmark
                </span>

                <input
                  name="landmark"
                  value={
                    form.landmark
                  }
                  onChange={
                    handleChange
                  }
                  maxLength={120}
                  placeholder="Optional"
                  className="mt-2 h-12 w-full border border-neutral-300 px-4 outline-none focus:border-neutral-950"
                />
              </label>

              <label>
                <span className="text-sm font-semibold">
                  City
                </span>

                <input
                  name="city"
                  value={
                    form.city
                  }
                  onChange={
                    handleChange
                  }
                  className="mt-2 h-12 w-full border border-neutral-300 px-4 outline-none focus:border-neutral-950"
                />
              </label>

              <label>
                <span className="text-sm font-semibold">
                  State
                </span>

                <input
                  name="state"
                  value={
                    form.state
                  }
                  onChange={
                    handleChange
                  }
                  className="mt-2 h-12 w-full border border-neutral-300 px-4 outline-none focus:border-neutral-950"
                />
              </label>

              <label>
                <span className="text-sm font-semibold">
                  PIN / Postal code
                </span>

                <input
                  name="postalCode"
                  value={
                    form.postalCode
                  }
                  onChange={
                    handleChange
                  }
                  maxLength={20}
                  className="mt-2 h-12 w-full border border-neutral-300 px-4 outline-none focus:border-neutral-950"
                />
              </label>

              <label className="flex items-center gap-3 self-end pb-3">
                <input
                  type="checkbox"
                  name="isDefault"
                  checked={
                    form.isDefault
                  }
                  onChange={
                    handleChange
                  }
                  className="h-4 w-4"
                />

                <span className="text-sm font-semibold">
                  Make this my default address
                </span>
              </label>

              <div className="flex flex-col gap-3 border-t border-neutral-200 pt-6 sm:col-span-2 sm:flex-row">
                <button
                  type="submit"
                  disabled={
                    saving
                  }
                  className="inline-flex items-center justify-center gap-2 bg-neutral-950 px-6 py-3 text-sm font-semibold text-white disabled:opacity-50"
                >
                  {saving ? (
                    <LoaderCircle
                      size={17}
                      className="animate-spin"
                    />
                  ) : (
                    <Save
                      size={17}
                    />
                  )}

                  {saving
                    ? "Saving..."
                    : editingId
                      ? "Update address"
                      : "Save address"}
                </button>

                <button
                  type="button"
                  onClick={
                    closeForm
                  }
                  disabled={
                    saving
                  }
                  className="border border-neutral-300 px-6 py-3 text-sm font-semibold"
                >
                  Cancel
                </button>
              </div>
            </form>
          </section>
        )}

        {/* LOADING */}

        {loading ? (
          <div className="mt-8 flex min-h-64 items-center justify-center border border-neutral-200 bg-white">
            <LoaderCircle
              className="animate-spin"
            />

            <span className="ml-3">
              Loading saved addresses...
            </span>
          </div>
        ) : addresses.length ===
          0 ? (
          <section className="mt-8 border border-neutral-200 bg-white px-6 py-16 text-center">
            <MapPin
              size={45}
              className="mx-auto text-neutral-300"
            />

            <h2 className="mt-5 font-serif text-2xl">
              No saved addresses
            </h2>

            <p className="mt-3 text-neutral-500">
              Add your first delivery address for faster checkout.
            </p>

            <button
              type="button"
              onClick={
                openNewAddress
              }
              className="mt-7 bg-neutral-950 px-6 py-3 text-sm font-semibold text-white"
            >
              Add address
            </button>
          </section>
        ) : (
          <section className="mt-8 grid gap-5 md:grid-cols-2">
            {addresses.map(
              (address) => {
                const Icon =
                  getLabelIcon(
                    address.label
                  );

                const busy =
                  actionId ===
                  address._id;

                return (
                  <article
                    key={
                      address._id
                    }
                    className={`relative border bg-white p-6 ${
                      address.isDefault
                        ? "border-amber-500"
                        : "border-neutral-200"
                    }`}
                  >
                    {address.isDefault && (
                      <span className="absolute right-4 top-4 inline-flex items-center gap-1.5 bg-amber-100 px-3 py-1.5 text-xs font-bold text-amber-900">
                        <BadgeCheck
                          size={14}
                        />

                        DEFAULT
                      </span>
                    )}

                    <div className="flex items-center gap-3">
                      <Icon
                        size={22}
                        className="text-amber-700"
                      />

                      <span className="text-xs font-bold uppercase tracking-wider text-neutral-500">
                        {address.label}
                      </span>
                    </div>

                    <h2 className="mt-5 font-serif text-xl">
                      {address.fullName}
                    </h2>

                    <p className="mt-3 leading-7 text-neutral-600">
                      {address.addressLine1}

                      {address.addressLine2 &&
                        `, ${address.addressLine2}`}

                      {address.landmark &&
                        `, ${address.landmark}`}
                    </p>

                    <p className="mt-2 text-neutral-600">
                      {address.city},{" "}
                      {address.state}{" "}
                      {address.postalCode}
                    </p>

                    <p className="mt-1 text-neutral-600">
                      {address.country}
                    </p>

                    <p className="mt-4 text-sm font-semibold">
                      {address.phone}
                    </p>

                    <div className="mt-6 flex flex-wrap gap-2 border-t border-neutral-200 pt-5">
                      <button
                        type="button"
                        onClick={() =>
                          openEditAddress(
                            address
                          )
                        }
                        disabled={
                          busy
                        }
                        className="inline-flex items-center gap-2 border border-neutral-300 px-4 py-2.5 text-sm font-semibold"
                      >
                        <Pencil
                          size={15}
                        />

                        Edit
                      </button>

                      {!address.isDefault && (
                        <button
                          type="button"
                          onClick={() =>
                            handleDefault(
                              address
                            )
                          }
                          disabled={
                            busy
                          }
                          className="inline-flex items-center gap-2 border border-amber-300 px-4 py-2.5 text-sm font-semibold text-amber-800"
                        >
                          {busy && (
                            <LoaderCircle
                              size={15}
                              className="animate-spin"
                            />
                          )}

                          Make default
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() =>
                          handleDelete(
                            address
                          )
                        }
                        disabled={
                          busy
                        }
                        className="inline-flex items-center gap-2 border border-red-200 px-4 py-2.5 text-sm font-semibold text-red-700"
                      >
                        <Trash2
                          size={15}
                        />

                        Delete
                      </button>
                    </div>
                  </article>
                );
              }
            )}
          </section>
        )}
      </div>
    </main>
  );
}

export default AddressBook;