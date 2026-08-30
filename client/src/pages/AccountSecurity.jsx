import {
  BadgeCheck,
  CircleAlert,
  Eye,
  EyeOff,
  KeyRound,
  LoaderCircle,
  LockKeyhole,
  ShieldCheck,
} from "lucide-react";

import {
  useState,
} from "react";

import {
  Link,
  useNavigate,
} from "react-router-dom";

import {
  changeCurrentPassword,
} from "../services/authService.js";

import useAuthStore from "../store/authStore.js";

/*
 * =====================================================
 * INITIAL FORM
 * =====================================================
 */

const initialForm = {
  currentPassword: "",
  newPassword: "",
  confirmPassword: "",
};

/*
 * =====================================================
 * PASSWORD REQUIREMENTS
 * =====================================================
 */

function getPasswordRules(
  password
) {
  return {
    minimum:
      password.length >= 8,

    uppercase:
      /[A-Z]/.test(
        password
      ),

    lowercase:
      /[a-z]/.test(
        password
      ),

    number:
      /[0-9]/.test(
        password
      ),
  };
}

/*
 * =====================================================
 * ACCOUNT SECURITY
 * =====================================================
 */

function AccountSecurity() {
  const navigate =
    useNavigate();

  const user =
    useAuthStore(
      (state) =>
        state.user
    );

  const token =
    useAuthStore(
      (state) =>
        state.token
    );

  const setAuth =
    useAuthStore(
      (state) =>
        state.setAuth
    );

  const [
    form,
    setForm,
  ] = useState(
    initialForm
  );

  const [
    visibility,
    setVisibility,
  ] = useState({
    current: false,
    next: false,
    confirm: false,
  });

  const [
    status,
    setStatus,
  ] = useState({
    loading: false,
    error: "",
    success: "",
  });

  const rules =
    getPasswordRules(
      form.newPassword
    );

  const passwordsMatch =
    Boolean(
      form.confirmPassword
    ) &&
    form.newPassword ===
      form.confirmPassword;

  /*
   * ===================================================
   * FORM CHANGE
   * ===================================================
   */

  function handleChange(
    event
  ) {
    const {
      name,
      value,
    } =
      event.target;

    setForm(
      (current) => ({
        ...current,

        [name]:
          value,
      })
    );

    setStatus(
      (current) => ({
        ...current,

        error: "",
        success: "",
      })
    );
  }

  /*
   * ===================================================
   * TOGGLE PASSWORD
   * ===================================================
   */

  function toggleVisibility(
    field
  ) {
    setVisibility(
      (current) => ({
        ...current,

        [field]:
          !current[field],
      })
    );
  }

  /*
   * ===================================================
   * SUBMIT
   * ===================================================
   */

  async function handleSubmit(
    event
  ) {
    event.preventDefault();

    if (
      status.loading
    ) {
      return;
    }

    const currentPassword =
      form.currentPassword;

    const newPassword =
      form.newPassword;

    const confirmPassword =
      form.confirmPassword;

    if (
      !currentPassword
    ) {
      setStatus({
        loading: false,

        error:
          "Please enter your current password.",

        success: "",
      });

      return;
    }

    if (
      newPassword.length <
      8
    ) {
      setStatus({
        loading: false,

        error:
          "New password must contain at least 8 characters.",

        success: "",
      });

      return;
    }

    if (
      !rules.uppercase ||
      !rules.lowercase ||
      !rules.number
    ) {
      setStatus({
        loading: false,

        error:
          "New password must contain uppercase, lowercase and numeric characters.",

        success: "",
      });

      return;
    }

    if (
      newPassword !==
      confirmPassword
    ) {
      setStatus({
        loading: false,

        error:
          "New password and confirmation do not match.",

        success: "",
      });

      return;
    }

    if (
      currentPassword ===
      newPassword
    ) {
      setStatus({
        loading: false,

        error:
          "Your new password must be different from your current password.",

        success: "",
      });

      return;
    }

    setStatus({
      loading: true,
      error: "",
      success: "",
    });

    try {
      const result =
        await changeCurrentPassword({
          currentPassword,
          newPassword,
          confirmPassword,
        });

      if (
        !result?.token ||
        !result?.user
      ) {
        throw new Error(
          "The server did not return the refreshed authentication session."
        );
      }

      /*
       * Replace old JWT immediately.
       */

      setAuth({
        user:
          result.user,

        token:
          result.token,
      });

      setForm(
        initialForm
      );

      setVisibility({
        current: false,
        next: false,
        confirm: false,
      });

      setStatus({
        loading: false,
        error: "",

        success:
          result.message ||
          "Password changed successfully.",
      });
    } catch (error) {
      setStatus({
        loading: false,

        error:
          error?.message ||
          "Password could not be changed.",

        success: "",
      });
    }
  }

  /*
   * ===================================================
   * RENDER
   * ===================================================
   */

  return (
    <main className="min-h-screen bg-stone-50 px-5 py-12 sm:py-14">
      <div className="mx-auto max-w-3xl">
        {/* HEADER */}

        <header className="border-b border-neutral-200 pb-8">
          <Link
            to="/account"
            className="text-sm font-semibold text-amber-700 transition hover:text-amber-900"
          >
            ← Back to account
          </Link>

          <div className="mt-7 flex h-14 w-14 items-center justify-center rounded-full bg-neutral-950 text-white">
            <ShieldCheck
              size={27}
            />
          </div>

          <p className="mt-6 text-xs font-semibold tracking-[0.3em] text-amber-700">
            ACCOUNT SECURITY
          </p>

          <h1 className="mt-3 font-serif text-4xl text-neutral-950 sm:text-5xl">
            Change password
          </h1>

          <p className="mt-4 max-w-2xl leading-7 text-neutral-600">
            Protect your ÉLÉGANCE account with a strong password that you do not use elsewhere.
          </p>
        </header>

        {/* SUCCESS */}

        {status.success && (
          <div className="mt-7 flex items-start gap-3 border border-emerald-200 bg-emerald-50 p-5 text-emerald-800">
            <BadgeCheck
              size={20}
              className="mt-0.5 shrink-0"
            />

            <div>
              <p className="font-semibold">
                Password updated
              </p>

              <p className="mt-1 text-sm">
                {status.success}
              </p>

              <p className="mt-2 text-xs">
                Older authentication sessions can no longer access protected account resources.
              </p>
            </div>
          </div>
        )}

        {/* ERROR */}

        {status.error && (
          <div className="mt-7 flex items-start gap-3 border border-red-200 bg-red-50 p-5 text-red-700">
            <CircleAlert
              size={20}
              className="mt-0.5 shrink-0"
            />

            <p>
              {status.error}
            </p>
          </div>
        )}

        <div className="mt-8 grid gap-7 lg:grid-cols-[1fr_240px]">
          {/* FORM */}

          <section className="border border-neutral-200 bg-white p-6 sm:p-8">
            <div className="flex items-center gap-3 border-b border-neutral-200 pb-6">
              <LockKeyhole
                size={23}
                className="text-amber-700"
              />

              <div>
                <p className="font-semibold text-neutral-950">
                  Password security
                </p>

                <p className="mt-1 text-sm text-neutral-500">
                  Signed in as{" "}
                  {user?.email ||
                    "customer"}
                </p>
              </div>
            </div>

            <form
              onSubmit={
                handleSubmit
              }
              className="mt-7 space-y-6"
            >
              {/* CURRENT PASSWORD */}

              <label className="block">
                <span className="text-sm font-semibold">
                  Current password
                </span>

                <div className="relative mt-2">
                  <KeyRound
                    size={18}
                    className="absolute left-4 top-1/2 -translate-y-1/2 text-neutral-400"
                  />

                  <input
                    type={
                      visibility.current
                        ? "text"
                        : "password"
                    }
                    name="currentPassword"
                    value={
                      form.currentPassword
                    }
                    onChange={
                      handleChange
                    }
                    autoComplete="current-password"
                    disabled={
                      status.loading
                    }
                    className="h-12 w-full border border-neutral-300 pl-11 pr-12 outline-none transition focus:border-neutral-950 disabled:bg-neutral-100"
                  />

                  <button
                    type="button"
                    onClick={() =>
                      toggleVisibility(
                        "current"
                      )
                    }
                    className="absolute right-4 top-1/2 -translate-y-1/2 text-neutral-500"
                    aria-label="Toggle current password visibility"
                  >
                    {visibility.current ? (
                      <EyeOff
                        size={18}
                      />
                    ) : (
                      <Eye
                        size={18}
                      />
                    )}
                  </button>
                </div>
              </label>

              {/* NEW PASSWORD */}

              <label className="block">
                <span className="text-sm font-semibold">
                  New password
                </span>

                <div className="relative mt-2">
                  <LockKeyhole
                    size={18}
                    className="absolute left-4 top-1/2 -translate-y-1/2 text-neutral-400"
                  />

                  <input
                    type={
                      visibility.next
                        ? "text"
                        : "password"
                    }
                    name="newPassword"
                    value={
                      form.newPassword
                    }
                    onChange={
                      handleChange
                    }
                    autoComplete="new-password"
                    disabled={
                      status.loading
                    }
                    maxLength={128}
                    className="h-12 w-full border border-neutral-300 pl-11 pr-12 outline-none transition focus:border-neutral-950 disabled:bg-neutral-100"
                  />

                  <button
                    type="button"
                    onClick={() =>
                      toggleVisibility(
                        "next"
                      )
                    }
                    className="absolute right-4 top-1/2 -translate-y-1/2 text-neutral-500"
                    aria-label="Toggle new password visibility"
                  >
                    {visibility.next ? (
                      <EyeOff
                        size={18}
                      />
                    ) : (
                      <Eye
                        size={18}
                      />
                    )}
                  </button>
                </div>
              </label>

              {/* RULES */}

              <div className="grid gap-2 border border-neutral-200 bg-stone-50 p-4 text-xs sm:grid-cols-2">
                <p
                  className={
                    rules.minimum
                      ? "text-emerald-700"
                      : "text-neutral-500"
                  }
                >
                  {rules.minimum
                    ? "✓"
                    : "○"}{" "}
                  At least 8 characters
                </p>

                <p
                  className={
                    rules.uppercase
                      ? "text-emerald-700"
                      : "text-neutral-500"
                  }
                >
                  {rules.uppercase
                    ? "✓"
                    : "○"}{" "}
                  Uppercase letter
                </p>

                <p
                  className={
                    rules.lowercase
                      ? "text-emerald-700"
                      : "text-neutral-500"
                  }
                >
                  {rules.lowercase
                    ? "✓"
                    : "○"}{" "}
                  Lowercase letter
                </p>

                <p
                  className={
                    rules.number
                      ? "text-emerald-700"
                      : "text-neutral-500"
                  }
                >
                  {rules.number
                    ? "✓"
                    : "○"}{" "}
                  Number
                </p>
              </div>

              {/* CONFIRM */}

              <label className="block">
                <span className="text-sm font-semibold">
                  Confirm new password
                </span>

                <div className="relative mt-2">
                  <LockKeyhole
                    size={18}
                    className="absolute left-4 top-1/2 -translate-y-1/2 text-neutral-400"
                  />

                  <input
                    type={
                      visibility.confirm
                        ? "text"
                        : "password"
                    }
                    name="confirmPassword"
                    value={
                      form.confirmPassword
                    }
                    onChange={
                      handleChange
                    }
                    autoComplete="new-password"
                    disabled={
                      status.loading
                    }
                    maxLength={128}
                    className="h-12 w-full border border-neutral-300 pl-11 pr-12 outline-none transition focus:border-neutral-950 disabled:bg-neutral-100"
                  />

                  <button
                    type="button"
                    onClick={() =>
                      toggleVisibility(
                        "confirm"
                      )
                    }
                    className="absolute right-4 top-1/2 -translate-y-1/2 text-neutral-500"
                    aria-label="Toggle password confirmation visibility"
                  >
                    {visibility.confirm ? (
                      <EyeOff
                        size={18}
                      />
                    ) : (
                      <Eye
                        size={18}
                      />
                    )}
                  </button>
                </div>

                {form.confirmPassword && (
                  <p
                    className={`mt-2 text-xs ${
                      passwordsMatch
                        ? "text-emerald-700"
                        : "text-red-700"
                    }`}
                  >
                    {passwordsMatch
                      ? "Passwords match."
                      : "Passwords do not match."}
                  </p>
                )}
              </label>

              <button
                type="submit"
                disabled={
                  status.loading
                }
                className="flex w-full items-center justify-center gap-2 bg-neutral-950 px-6 py-4 text-sm font-semibold text-white transition hover:bg-amber-800 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {status.loading ? (
                  <LoaderCircle
                    size={18}
                    className="animate-spin"
                  />
                ) : (
                  <ShieldCheck
                    size={18}
                  />
                )}

                {status.loading
                  ? "Changing password..."
                  : "Change password"}
              </button>
            </form>
          </section>

          {/* SECURITY INFO */}

          <aside className="border border-neutral-200 bg-white p-6">
            <ShieldCheck
              size={25}
              className="text-amber-700"
            />

            <h2 className="mt-5 font-serif text-xl">
              Session protection
            </h2>

            <p className="mt-4 text-sm leading-6 text-neutral-600">
              After your password is changed, previously issued authentication tokens become invalid.
            </p>

            <div className="mt-6 border-t border-neutral-200 pt-5">
              <p className="text-xs font-semibold uppercase tracking-wider text-neutral-400">
                Current session
              </p>

              <p className="mt-2 text-sm font-semibold text-emerald-700">
                {token
                  ? "Authenticated"
                  : "Unavailable"}
              </p>
            </div>

            <button
              type="button"
              onClick={() =>
                navigate(
                  "/account"
                )
              }
              className="mt-7 w-full border border-neutral-300 px-4 py-3 text-sm font-semibold transition hover:border-neutral-950"
            >
              Account dashboard
            </button>
          </aside>
        </div>
      </div>
    </main>
  );
}

export default AccountSecurity;