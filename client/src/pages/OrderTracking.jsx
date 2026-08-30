import {
  PackageSearch,
} from "lucide-react";

import {
  useState,
} from "react";

import {
  useNavigate,
} from "react-router-dom";

function OrderTracking() {
  const navigate =
    useNavigate();

  const [form, setForm] =
    useState({
      orderNumber: "",
      trackingToken: "",
    });

  const [error, setError] =
    useState("");

  function handleChange(event) {
    const {
      name,
      value,
    } = event.target;

    setForm((current) => ({
      ...current,
      [name]: value,
    }));

    setError("");
  }

  function handleSubmit(event) {
    event.preventDefault();

    const orderNumber =
      form.orderNumber.trim();

    const trackingToken =
      form.trackingToken.trim();

    if (
      !orderNumber ||
      !trackingToken
    ) {
      setError(
        "Enter both the order number and tracking token."
      );

      return;
    }

    navigate(
      `/order-success/${encodeURIComponent(
        orderNumber
      )}?token=${encodeURIComponent(
        trackingToken
      )}`
    );
  }

  return (
    <main className="min-h-[80vh] bg-stone-100 px-4 py-16">
      <div className="mx-auto max-w-xl border border-neutral-200 bg-white p-7 sm:p-10">
        <PackageSearch
          size={42}
          className="text-amber-700"
        />

        <p className="mt-5 text-xs font-semibold tracking-[0.3em] text-amber-700">
          ORDER TRACKING
        </p>

        <h1 className="mt-3 font-serif text-4xl">
          Track your order
        </h1>

        <p className="mt-4 leading-7 text-neutral-600">
          Enter the order number and private
          tracking token received after
          checkout.
        </p>

        {error && (
          <div className="mt-6 border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            {error}
          </div>
        )}

        <form
          onSubmit={handleSubmit}
          className="mt-8 space-y-6"
        >
          <label className="block">
            <span className="text-sm font-semibold">
              Order number
            </span>

            <input
              name="orderNumber"
              value={
                form.orderNumber
              }
              onChange={
                handleChange
              }
              placeholder="ELG-20260717-..."
              className="mt-2 h-12 w-full border border-neutral-300 px-4 outline-none focus:border-neutral-950"
            />
          </label>

          <label className="block">
            <span className="text-sm font-semibold">
              Tracking token
            </span>

            <input
              name="trackingToken"
              value={
                form.trackingToken
              }
              onChange={
                handleChange
              }
              placeholder="Paste your private tracking token"
              className="mt-2 h-12 w-full border border-neutral-300 px-4 outline-none focus:border-neutral-950"
            />
          </label>

          <button
            type="submit"
            className="w-full bg-neutral-950 px-6 py-4 text-sm font-semibold text-white hover:bg-amber-800"
          >
            Track order
          </button>
        </form>
      </div>
    </main>
  );
}

export default OrderTracking;