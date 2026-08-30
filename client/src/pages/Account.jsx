import {
  Boxes,
  Eye,
  EyeOff,
  LockKeyhole,
  LogOut,
  MapPin,
  MessageSquareText,
  PackageCheck,
  ShieldCheck,
  UserRound,
} from "lucide-react";

import {
  useState,
} from "react";

import {
  Link,
  useLocation,
  useNavigate,
} from "react-router-dom";

import {
  loginUser,
  registerUser,
} from "../services/authService.js";

import useAuthStore from "../store/authStore.js";

const inputClass =
  "mt-2 h-12 w-full border border-neutral-300 bg-white px-4 text-sm outline-none transition focus:border-neutral-950";

function isValidEmail(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(
    String(value || "").trim()
  );
}

function getPasswordChecks(password) {
  const value =
    String(password || "");

  return {
    length:
      value.length >= 8 &&
      value.length <= 128,

    lowercase:
      /[a-z]/.test(value),

    uppercase:
      /[A-Z]/.test(value),

    number:
      /[0-9]/.test(value),

    special:
      /[^A-Za-z0-9]/.test(value),
  };
}

function isStrongPassword(password) {
  return Object.values(
    getPasswordChecks(password)
  ).every(Boolean);
}

function PasswordRequirement({
  passed,
  children,
}) {
  return (
    <li
      className={
        passed
          ? "text-emerald-700"
          : "text-neutral-500"
      }
    >
      <span
        className="mr-2"
        aria-hidden="true"
      >
        {passed ? "✓" : "○"}
      </span>

      {children}
    </li>
  );
}

function PasswordInput({
  id,
  label,
  value,
  onChange,
  autoComplete,
  disabled,
}) {
  const [
    visible,
    setVisible,
  ] = useState(false);

  return (
    <label
      htmlFor={id}
      className="block"
    >
      <span className="text-sm font-semibold text-neutral-800">
        {label}
      </span>

      <div className="relative">
        <input
          id={id}
          type={
            visible
              ? "text"
              : "password"
          }
          value={value}
          onChange={onChange}
          autoComplete={autoComplete}
          disabled={disabled}
          required
          className={`${inputClass} pr-12 disabled:cursor-not-allowed disabled:bg-neutral-100`}
        />

        <button
          type="button"
          onClick={() =>
            setVisible(
              (current) =>
                !current
            )
          }
          disabled={disabled}
          className="absolute right-0 top-2 flex h-12 w-12 items-center justify-center text-neutral-500 transition hover:text-neutral-950 disabled:cursor-not-allowed"
          aria-label={
            visible
              ? `Hide ${label.toLowerCase()}`
              : `Show ${label.toLowerCase()}`
          }
        >
          {visible ? (
            <EyeOff size={18} />
          ) : (
            <Eye size={18} />
          )}
        </button>
      </div>
    </label>
  );
}

function AccountLink({
  to,
  icon,
  title,
  description,
}) {
  return (
    <Link
      to={to}
      className="group flex items-start gap-4 border border-neutral-200 bg-white p-5 transition hover:border-amber-700"
    >
      <span className="flex h-11 w-11 shrink-0 items-center justify-center bg-stone-100 text-neutral-800 transition group-hover:bg-amber-50 group-hover:text-amber-800">
        {icon}
      </span>

      <span>
        <span className="block font-semibold text-neutral-950">
          {title}
        </span>

        <span className="mt-1 block text-sm leading-6 text-neutral-500">
          {description}
        </span>
      </span>
    </Link>
  );
}

function Account() {
  const location =
    useLocation();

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

  const storedAuthentication =
    useAuthStore(
      (state) =>
        state.isAuthenticated
    );

  const login =
    useAuthStore(
      (state) =>
        state.login
    );

  const logout =
    useAuthStore(
      (state) =>
        state.logout
    );

  const isAuthenticated =
    Boolean(
      storedAuthentication &&
        token
    );

  const [
    mode,
    setMode,
  ] = useState("login");

  const [
    loginForm,
    setLoginForm,
  ] = useState({
    email: "",
    password: "",
  });

  const [
    registrationForm,
    setRegistrationForm,
  ] = useState({
    name: "",
    email: "",
    password: "",
    confirmPassword: "",
  });

  const [
    status,
    setStatus,
  ] = useState({
    loading: false,
    error: "",
  });

  const passwordChecks =
    getPasswordChecks(
      registrationForm.password
    );

  function switchMode(nextMode) {
    if (status.loading) {
      return;
    }

    setMode(nextMode);

    setStatus({
      loading: false,
      error: "",
    });
  }

  function getDestination() {
    const requestedDestination =
      location.state?.from;

    if (
      typeof requestedDestination ===
        "string" &&
      requestedDestination.startsWith(
        "/"
      ) &&
      ![
        "/login",
        "/account",
      ].includes(
        requestedDestination
      )
    ) {
      return requestedDestination;
    }

    return "/";
  }

  async function handleLogin(
    event
  ) {
    event.preventDefault();

    const email =
      loginForm.email
        .trim()
        .toLowerCase();

    if (!isValidEmail(email)) {
      setStatus({
        loading: false,
        error:
          "Please provide a valid email address.",
      });

      return;
    }

    if (!loginForm.password) {
      setStatus({
        loading: false,
        error:
          "Password is required.",
      });

      return;
    }

    setStatus({
      loading: true,
      error: "",
    });

    try {
      const authData =
        await loginUser({
          email,
          password:
            loginForm.password,
        });

      if (
        !authData?.user ||
        !authData?.token
      ) {
        throw new Error(
          "The server returned incomplete authentication information."
        );
      }

      login({
        user:
          authData.user,

        token:
          authData.token,
      });

      navigate(
        getDestination(),
        {
          replace: true,
        }
      );
    } catch (error) {
      setStatus({
        loading: false,

        error:
          error?.message ||
          "Sign in failed.",
      });
    }
  }

  async function handleRegistration(
    event
  ) {
    event.preventDefault();

    const name =
      registrationForm.name
        .trim();

    const email =
      registrationForm.email
        .trim()
        .toLowerCase();

    if (
      name.length < 2 ||
      name.length > 80
    ) {
      setStatus({
        loading: false,

        error:
          "Name must contain between 2 and 80 characters.",
      });

      return;
    }

    if (!isValidEmail(email)) {
      setStatus({
        loading: false,

        error:
          "Please provide a valid email address.",
      });

      return;
    }

    if (
      !isStrongPassword(
        registrationForm.password
      )
    ) {
      setStatus({
        loading: false,

        error:
          "Password must contain 8 to 128 characters with lowercase, uppercase, number and special character.",
      });

      return;
    }

    if (
      registrationForm.password !==
      registrationForm.confirmPassword
    ) {
      setStatus({
        loading: false,

        error:
          "Password and confirmation do not match.",
      });

      return;
    }

    setStatus({
      loading: true,
      error: "",
    });

    try {
      const authData =
        await registerUser({
          name,
          email,

          password:
            registrationForm.password,
        });

      if (
        !authData?.user ||
        !authData?.token
      ) {
        throw new Error(
          "The server returned incomplete authentication information."
        );
      }

      login({
        user:
          authData.user,

        token:
          authData.token,
      });

      navigate(
        getDestination(),
        {
          replace: true,
        }
      );
    } catch (error) {
      setStatus({
        loading: false,

        error:
          error?.message ||
          "The account could not be created.",
      });
    }
  }

  function handleLogout() {
    logout();

    navigate(
      "/",
      {
        replace: true,
      }
    );
  }

  if (isAuthenticated) {
    const isAdmin =
      user?.role === "admin";

    return (
      <main className="min-h-[70vh] bg-stone-50 px-6 py-14 lg:px-8">
        <div className="mx-auto max-w-5xl">
          <section className="border border-neutral-200 bg-white p-7 sm:p-10">
            <div className="flex flex-col justify-between gap-6 sm:flex-row sm:items-center">
              <div className="flex items-center gap-5">
                <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-neutral-950 text-white">
                  <UserRound
                    size={28}
                  />
                </span>

                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.2em] text-amber-700">
                    My account
                  </p>

                  <h1 className="mt-2 font-serif text-3xl text-neutral-950 sm:text-4xl">
                    {user?.name ||
                      "Customer"}
                  </h1>

                  <p className="mt-2 text-sm text-neutral-500">
                    {user?.email}
                  </p>

                  {isAdmin && (
                    <span className="mt-3 inline-flex bg-amber-50 px-3 py-1 text-xs font-bold uppercase tracking-wide text-amber-800">
                      Administrator
                    </span>
                  )}
                </div>
              </div>

              <button
                type="button"
                onClick={
                  handleLogout
                }
                className="inline-flex h-12 items-center justify-center gap-2 border border-neutral-300 px-5 text-sm font-semibold text-neutral-700 transition hover:border-red-300 hover:bg-red-50 hover:text-red-700"
              >
                <LogOut size={17} />
                Sign out
              </button>
            </div>
          </section>

          <section className="mt-8">
            <h2 className="font-serif text-2xl text-neutral-950">
              Account management
            </h2>

            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <AccountLink
                to="/account/orders"
                icon={
                  <PackageCheck
                    size={21}
                  />
                }
                title="My Orders"
                description="Review purchases, invoices and delivery status."
              />

              <AccountLink
                to="/account/addresses"
                icon={
                  <MapPin
                    size={21}
                  />
                }
                title="Address Book"
                description="Manage delivery and billing addresses."
              />

              <AccountLink
                to="/account/security"
                icon={
                  <LockKeyhole
                    size={21}
                  />
                }
                title="Account Security"
                description="Update profile information and change password."
              />

              {isAdmin && (
                <AccountLink
                  to="/admin/products"
                  icon={
                    <Boxes
                      size={21}
                    />
                  }
                  title="Product Management"
                  description="Create, edit, publish and archive catalogue products."
                />
              )}

              {isAdmin && (
                <AccountLink
                  to="/admin/orders"
                  icon={
                    <ShieldCheck
                      size={21}
                    />
                  }
                  title="Admin Orders"
                  description="Manage customer orders, payments and fulfilment."
                />
              )}

              {isAdmin && (
                <AccountLink
                  to="/admin/reviews"
                  icon={
                    <MessageSquareText
                      size={21}
                    />
                  }
                  title="Admin Reviews"
                  description="Moderate customer ratings and product reviews."
                />
              )}
            </div>
          </section>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-[75vh] bg-stone-50 px-6 py-14 lg:px-8">
      <div className="mx-auto grid max-w-5xl overflow-hidden border border-neutral-200 bg-white lg:grid-cols-[0.9fr_1.1fr]">
        <section className="bg-neutral-950 p-8 text-white sm:p-12">
          <p className="text-xs font-semibold uppercase tracking-[0.24em] text-amber-500">
            ELEGANCE ACCOUNT
          </p>

          <h1 className="mt-6 font-serif text-4xl leading-tight sm:text-5xl">
            Welcome to your personal wardrobe.
          </h1>

          <p className="mt-6 max-w-md leading-8 text-neutral-300">
            Sign in to manage orders, addresses, wishlist and account security.
          </p>

          <div className="mt-10 space-y-5 border-t border-neutral-700 pt-8 text-sm text-neutral-300">
            <p className="flex items-center gap-3">
              <PackageCheck
                size={19}
                className="text-amber-500"
              />
              Follow orders and invoices
            </p>

            <p className="flex items-center gap-3">
              <MapPin
                size={19}
                className="text-amber-500"
              />
              Manage saved addresses
            </p>

            <p className="flex items-center gap-3">
              <LockKeyhole
                size={19}
                className="text-amber-500"
              />
              Protect your account
            </p>
          </div>
        </section>

        <section className="p-7 sm:p-12">
          <div
            className="grid grid-cols-2 border-b border-neutral-200"
            role="tablist"
            aria-label="Authentication"
          >
            <button
              type="button"
              role="tab"
              aria-selected={
                mode === "login"
              }
              onClick={() =>
                switchMode(
                  "login"
                )
              }
              className={`border-b-2 px-4 py-4 text-sm font-semibold transition ${
                mode === "login"
                  ? "border-neutral-950 text-neutral-950"
                  : "border-transparent text-neutral-500 hover:text-neutral-950"
              }`}
            >
              Sign in
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={
                mode ===
                "register"
              }
              onClick={() =>
                switchMode(
                  "register"
                )
              }
              className={`border-b-2 px-4 py-4 text-sm font-semibold transition ${
                mode === "register"
                  ? "border-neutral-950 text-neutral-950"
                  : "border-transparent text-neutral-500 hover:text-neutral-950"
              }`}
            >
              Create account
            </button>
          </div>

          {status.error && (
            <div
              role="alert"
              className="mt-6 border border-red-200 bg-red-50 px-4 py-3 text-sm leading-6 text-red-700"
            >
              {status.error}
            </div>
          )}

          {mode === "login" ? (
            <form
              onSubmit={
                handleLogin
              }
              className="mt-8 space-y-6"
            >
              <div>
                <p className="font-serif text-3xl text-neutral-950">
                  Sign in
                </p>

                <p className="mt-2 text-sm leading-6 text-neutral-500">
                  Continue to your ELEGANCE account.
                </p>
              </div>

              <label
                htmlFor="login-email"
                className="block"
              >
                <span className="text-sm font-semibold text-neutral-800">
                  Email address
                </span>

                <input
                  id="login-email"
                  type="email"
                  value={
                    loginForm.email
                  }
                  onChange={(event) =>
                    setLoginForm(
                      (current) => ({
                        ...current,
                        email:
                          event.target
                            .value,
                      })
                    )
                  }
                  autoComplete="email"
                  disabled={
                    status.loading
                  }
                  required
                  className={`${inputClass} disabled:cursor-not-allowed disabled:bg-neutral-100`}
                />
              </label>

              <PasswordInput
                id="login-password"
                label="Password"
                value={
                  loginForm.password
                }
                onChange={(event) =>
                  setLoginForm(
                    (current) => ({
                      ...current,
                      password:
                        event.target
                          .value,
                    })
                  )
                }
                autoComplete="current-password"
                disabled={
                  status.loading
                }
              />

              <button
                type="submit"
                disabled={
                  status.loading
                }
                className="h-13 flex w-full items-center justify-center bg-neutral-950 px-6 py-4 text-sm font-semibold text-white transition hover:bg-amber-800 disabled:cursor-not-allowed disabled:bg-neutral-400"
              >
                {status.loading
                  ? "Signing in..."
                  : "Sign in"}
              </button>
            </form>
          ) : (
            <form
              onSubmit={
                handleRegistration
              }
              className="mt-8 space-y-6"
            >
              <div>
                <p className="font-serif text-3xl text-neutral-950">
                  Create account
                </p>

                <p className="mt-2 text-sm leading-6 text-neutral-500">
                  Create a secure account for faster shopping.
                </p>
              </div>

              <label
                htmlFor="register-name"
                className="block"
              >
                <span className="text-sm font-semibold text-neutral-800">
                  Full name
                </span>

                <input
                  id="register-name"
                  value={
                    registrationForm.name
                  }
                  onChange={(event) =>
                    setRegistrationForm(
                      (current) => ({
                        ...current,

                        name:
                          event.target
                            .value,
                      })
                    )
                  }
                  autoComplete="name"
                  disabled={
                    status.loading
                  }
                  required
                  minLength={2}
                  maxLength={80}
                  className={`${inputClass} disabled:cursor-not-allowed disabled:bg-neutral-100`}
                />
              </label>

              <label
                htmlFor="register-email"
                className="block"
              >
                <span className="text-sm font-semibold text-neutral-800">
                  Email address
                </span>

                <input
                  id="register-email"
                  type="email"
                  value={
                    registrationForm.email
                  }
                  onChange={(event) =>
                    setRegistrationForm(
                      (current) => ({
                        ...current,

                        email:
                          event.target
                            .value,
                      })
                    )
                  }
                  autoComplete="email"
                  disabled={
                    status.loading
                  }
                  required
                  className={`${inputClass} disabled:cursor-not-allowed disabled:bg-neutral-100`}
                />
              </label>

              <PasswordInput
                id="register-password"
                label="Password"
                value={
                  registrationForm.password
                }
                onChange={(event) =>
                  setRegistrationForm(
                    (current) => ({
                      ...current,

                      password:
                        event.target
                          .value,
                    })
                  )
                }
                autoComplete="new-password"
                disabled={
                  status.loading
                }
              />

              <ul className="grid gap-2 text-xs sm:grid-cols-2">
                <PasswordRequirement
                  passed={
                    passwordChecks.length
                  }
                >
                  8–128 characters
                </PasswordRequirement>

                <PasswordRequirement
                  passed={
                    passwordChecks.lowercase
                  }
                >
                  One lowercase letter
                </PasswordRequirement>

                <PasswordRequirement
                  passed={
                    passwordChecks.uppercase
                  }
                >
                  One uppercase letter
                </PasswordRequirement>

                <PasswordRequirement
                  passed={
                    passwordChecks.number
                  }
                >
                  One number
                </PasswordRequirement>

                <PasswordRequirement
                  passed={
                    passwordChecks.special
                  }
                >
                  One special character
                </PasswordRequirement>
              </ul>

              <PasswordInput
                id="register-confirm-password"
                label="Confirm password"
                value={
                  registrationForm.confirmPassword
                }
                onChange={(event) =>
                  setRegistrationForm(
                    (current) => ({
                      ...current,

                      confirmPassword:
                        event.target
                          .value,
                    })
                  )
                }
                autoComplete="new-password"
                disabled={
                  status.loading
                }
              />

              <button
                type="submit"
                disabled={
                  status.loading
                }
                className="flex w-full items-center justify-center bg-neutral-950 px-6 py-4 text-sm font-semibold text-white transition hover:bg-amber-800 disabled:cursor-not-allowed disabled:bg-neutral-400"
              >
                {status.loading
                  ? "Creating account..."
                  : "Create account"}
              </button>
            </form>
          )}
        </section>
      </div>
    </main>
  );
}

export default Account;