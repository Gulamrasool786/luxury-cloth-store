
import {
  Boxes,
  Heart,
  Menu,
  PackageCheck,
  Search,
  ShieldCheck,
  ShoppingBag,
  UserRound,
  X,
} from "lucide-react";

import { useState, useEffect } from "react";
import { Link, NavLink } from "react-router-dom";

import useAuthStore from "../../store/authStore";
import useCartStore from "../../store/cartStore";
import useWishlistStore from "../../store/wishlistStore";

const navigationItems = [
  { label: "Women", path: "/women" },
  { label: "Men", path: "/men" },
  { label: "Kids", path: "/kids" },
  { label: "Collections", path: "/collections" },
  { label: "New Arrivals", path: "/new-arrivals" },
];

function Navbar() {
  const [isMenuOpen, setIsMenuOpen] = useState(false);

  const wishlistCount = useWishlistStore((state) =>
    Array.isArray(state.items) ? state.items.length : 0
  );

  const loadWishlist = useWishlistStore(
    (state) => state.loadWishlist
  );

  const resetWishlist = useWishlistStore(
    (state) => state.resetWishlist
  );

  const cartCount = useCartStore((state) =>
    Array.isArray(state.items)
      ? state.items.reduce(
          (total, item) => total + Number(item.quantity || 0),
          0
        )
      : 0
  );

  const token = useAuthStore((state) => state.token);
  const user = useAuthStore((state) => state.user);

  const storedAuthentication = useAuthStore(
    (state) => state.isAuthenticated
  );

  const isAuthenticated = Boolean(
    storedAuthentication || token
  );

  useEffect(() => {
    if (isAuthenticated) {
      loadWishlist().catch((error) => {
        console.error(
          "Navbar wishlist loading failed:",
          error
        );
      });

      return;
    }

    resetWishlist();
  }, [
    isAuthenticated,
    loadWishlist,
    resetWishlist,
  ]);

  const isAdmin =
    isAuthenticated && user?.role === "admin";

  const canViewMyOrders =
    isAuthenticated &&
    (
      !user?.role ||
      ["customer", "admin"].includes(user?.role)
    );

  const accountPath =
    isAuthenticated ? "/account" : "/login";

  const accountLabel =
    isAuthenticated ? "Account" : "Sign in";

  function openMenu() {
    setIsMenuOpen(true);
  }

  function closeMenu() {
    setIsMenuOpen(false);
  }

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-neutral-200 bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex h-20 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <button
            type="button"
            onClick={openMenu}
            className="rounded-full p-2 transition hover:bg-neutral-100 lg:hidden"
            aria-label="Open navigation menu"
 Kinect            aria-expanded={isMenuOpen}
          >
            <Menu size={22} />
          </button>

          <Link
            to="/"
            className="flex flex-col items-center"
            aria-label="Élégance home"
          >
            <span className="font-serif text-xl tracking-[0.25em] text-neutral-950 sm:text-2xl">
              ÉLÉGANCE
            </span>

            <span className="mt-1 text-[8px] tracking-[0.3em] text-neutral-500 sm:text-[9px]">
              LUXURY FASHION
            </span>
          </Link>

          <nav className="hidden items-center gap-7 lg:flex">
            {navigationItems.map((item) => (
              <NavLink
                key={item.label}
                to={item.path}
                className={({ isActive }) =>
                  `relative py-7 text-sm tracking-wide transition ${
                    isActive
                      ? "text-amber-700"
                      : "text-neutral-700 hover:text-amber-700"
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>

          <div className="flex items-center gap-1 sm:gap-2">
            <Link
              to="/products"
              className="rounded-full p-2 transition hover:bg-neutral-100"
              aria-label="Search and browse products"
            >
              <Search size={20} />
            </Link>

            <Link
              to={accountPath}
              className="hidden rounded-full p-2 transition hover:bg-neutral-100 sm:block"
              aria-label={
                isAuthenticated
                  ? "Customer account"
                  : "Sign in"
              }
            >
              <UserRound size={20} />
            </Link>

            {canViewMyOrders && (
              <Link
                to="/account/orders"
                className="hidden items-center gap-2 border-l border-neutral-200 px-3 text-sm font-semibold text-neutral-700 transition hover:text-amber-700 lg:flex"
              >
                <PackageCheck size={18} />
                My Orders
              </Link>
            )}

            {isAdmin && (
              <>
                <Link
                  to="/admin/orders"
                  className="hidden items-center gap-2 border-l border-neutral-200 px-3 text-sm font-semibold text-neutral-700 transition hover:text-amber-700 lg:flex"
                >
                  <ShieldCheck size={18} />
                  Admin Orders
                </Link>

                <NavLink
                  to="/admin/products"
                  title="Admin Product Management"
                  aria-label="Admin Product Management"
                  className={({ isActive }) =>
                    `hidden items-center gap-2 border-l border-neutral-200 px-3 text-sm font-semibold transition lg:flex ${
                      isActive
                        ? "text-amber-700"
                        : "text-neutral-700 hover:text-amber-700"
                    }`
                  }
                >
                  <Boxes size={18} className="shrink-0" />
                  <span className="hidden xl:inline">
                    Products
                  </span>
                </NavLink>
              </>
            )}

            <Link
              to="/wishlist"
              className="relative hidden rounded-full p-2 transition hover:bg-neutral-100 sm:block"
              aria-label={`Wishlist with ${wishlistCount} items`}
            >
              <Heart size={20} />

              {wishlistCount > 0 && (
                <span className="absolute right-0 top-0 flex h-4 min-w-4 items-center justify-center rounded-full bg-amber-700 px-1 text-[9px] text-white">
                  {wishlistCount > 99
                    ? "99+"
                    : wishlistCount}
                </span>
              )}
            </Link>

            <Link
              to="/cart"
              className="relative rounded-full p-2 transition hover:bg-neutral-100"
              aria-label={`Shopping bag with ${cartCount} items`}
            >
              <ShoppingBag size={20} />

              {cartCount > 0 && (
                <span className="absolute right-0 top-0 flex h-4 min-w-4 items-center justify-center rounded-full bg-amber-700 px-1 text-[9px] text-white">
                  {cartCount > 99 ? "99+" : cartCount}
                </span>
              )}
            </Link>
          </div>
        </div>
      </header>

      {isMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button
            type="button"
            className="absolute inset-0 bg-black/60 backdrop-blur-sm"
            onClick={closeMenu}
            aria-label="Close navigation overlay"
          />

          <aside
            className="relative h-full w-[85%] max-w-sm overflow-y-auto bg-white p-6 shadow-2xl"
            aria-label="Mobile navigation"
          >
            <div className="flex items-center justify-between border-b border-neutral-200 pb-5">
              <Link to="/" onClick={closeMenu}>
                <span className="font-serif text-xl tracking-[0.25em]">
                  ÉLÉGANCE
                </span>
              </Link>

              <button
                type="button"
                onClick={closeMenu}
                className="rounded-full p-2 transition hover:bg-neutral-100"
                aria-label="Close navigation menu"
              >
                <X size={22} />
              </button>
            </div>

            {isAuthenticated && user && (
              <div className="mt-6 border border-neutral-200 bg-stone-50 p-4">
                <p className="text-xs uppercase tracking-[0.18em] text-neutral-500">
                  Signed in as
                </p>

                <p className="mt-2 font-semibold text-neutral-950">
                  {user.name || user.email || "Customer"}
                </p>

                {user.email && user.name && (
                  <p className="mt-1 text-xs text-neutral-500">
                    {user.email}
                  </p>
                )}
              </div>
            )}

            <nav className="mt-8 flex flex-col">
              {navigationItems.map((item) => (
                <NavLink
                  key={item.label}
                  to={item.path}
                  onClick={closeMenu}
                  className={({ isActive }) =>
                    `border-b border-neutral-100 py-4 text-base tracking-wide ${
                      isActive
                        ? "text-amber-700"
                        : "text-neutral-800"
                    }`
                  }
                >
                  {item.label}
                </NavLink>
              ))}

              <NavLink
                to="/products"
                onClick={closeMenu}
                className={({ isActive }) =>
                  `border-b border-neutral-100 py-4 text-base tracking-wide ${
                    isActive
                      ? "text-amber-700"
                      : "text-neutral-800"
                  }`
                }
              >
                Browse Products
              </NavLink>
            </nav>

            <div className="mt-8 grid grid-cols-2 gap-3">
              <Link
                to={accountPath}
                onClick={closeMenu}
                className="flex items-center justify-center gap-2 border border-neutral-200 px-4 py-3 text-sm transition hover:border-amber-700 hover:text-amber-700"
              >
                <UserRound size={18} />
                {accountLabel}
              </Link>

              <Link
                to="/wishlist"
                onClick={closeMenu}
                className="relative flex items-center justify-center gap-2 border border-neutral-200 px-4 py-3 text-sm transition hover:border-amber-700 hover:text-amber-700"
              >
                <Heart size={18} />
                Wishlist

                {wishlistCount > 0 && (
                  <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-amber-700 px-1 text-[10px] text-white">
                    {wishlistCount > 99
                      ? "99+"
                      : wishlistCount}
                  </span>
                )}
              </Link>

              {canViewMyOrders && (
                <Link
                  to="/account/orders"
                  onClick={closeMenu}
                  className="col-span-2 flex items-center justify-center gap-2 border border-neutral-200 px-4 py-3 text-sm font-semibold transition hover:border-amber-700 hover:text-amber-700"
                >
                  <PackageCheck size={18} />
                  My Orders
                </Link>
              )}

              {isAdmin && (
                <>
                  <Link
                    to="/admin/orders"
                    onClick={closeMenu}
                    className="col-span-2 flex items-center justify-center gap-2 border-neutral-950 bg-neutral-950 px-4 py-3 text-sm font-semibold text-white"
                  >
                    <ShieldCheck size={18} />
                    Admin Order Management
                  </Link>

                  <NavLink
                    to="/admin/products"
                    onClick={closeMenu}
                    className={({ isActive }) =>
                      `col-span-2 flex items-center justify-center gap-2 border px-4 py-3 text-sm font-semibold transition ${
                        isActive
                          ? "border-amber-700 bg-amber-50 text-amber-800"
                          : "border-neutral-200 hover:border-amber-700 hover:text-amber-700"
                      }`
                    }
                  >
                    <Boxes size={18} />
                    Admin Product Management
                  </NavLink>
                </>
              )}

              <Link
                to="/cart"
                onClick={closeMenu}
                className="col-span-2 flex items-center justify-center gap-2 border border-neutral-200 px-4 py-3 text-sm font-semibold transition hover:border-amber-700 hover:text-amber-700"
              >
                <ShoppingBag size={18} />
                Shopping Bag

                {cartCount > 0 && (
                  <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-amber-700 px-1 text-[10px] text-white">
                    {cartCount > 99 ? "99+" : cartCount}
                  </span>
                )}
              </Link>
            </div>
          </aside>
        </div>
      )}
    </>
  );
}

export default Navbar;