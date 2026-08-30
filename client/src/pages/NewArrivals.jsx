import {
  Navigate,
  useLocation,
} from "react-router-dom";

import Products from "./Products.jsx";

function NewArrivals() {
  const location = useLocation();

  const searchParams =
    new URLSearchParams(location.search);

  /*
   * The New Arrivals page must always apply
   * this permanent product filter.
   */
  if (
    searchParams.get("newArrival") !==
    "true"
  ) {
    searchParams.set(
      "newArrival",
      "true"
    );

    searchParams.delete("page");

    return (
      <Navigate
        replace
        to={{
          pathname: "/new-arrivals",
          search:
            searchParams.toString(),
        }}
      />
    );
  }

  return (
    <Products
      title="New Arrivals"
      fixedNewArrival
    />
  );
}

export default NewArrivals;