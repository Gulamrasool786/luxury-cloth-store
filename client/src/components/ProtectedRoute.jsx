import {
  Navigate,
  useLocation,
} from "react-router-dom";

import useAuthStore from "../store/authStore.js";

function ProtectedRoute({
  children,
  allowedRoles = [],
}) {
  const location =
    useLocation();

  const token =
    useAuthStore(
      (state) =>
        state.token
    );

  const user =
    useAuthStore(
      (state) =>
        state.user
    );

  const storedAuthentication =
    useAuthStore(
      (state) =>
        state.isAuthenticated
    );

  const isAuthenticated =
    Boolean(
      storedAuthentication &&
        token
    );

  if (!isAuthenticated) {
    return (
      <Navigate
        to="/login"
        replace
        state={{
          from:
            location.pathname +
            location.search,
        }}
      />
    );
  }

  if (
    allowedRoles.length >
      0 &&
    !allowedRoles.includes(
      user?.role
    )
  ) {
    return (
      <Navigate
        to="/"
        replace
      />
    );
  }

  return children;
}

export default ProtectedRoute;