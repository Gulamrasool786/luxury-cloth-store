import {
  ArrowLeft,
  BriefcaseBusiness,
  CheckCircle2,
  CircleAlert,
  CreditCard,
  Home,
  ImageOff,
  LoaderCircle,
  LockKeyhole,
  MapPin,
  PackageCheck,
  ShieldCheck,
  Truck,
} from "lucide-react";

import {
  useEffect,
  useMemo,
  useState,
} from "react";

import {
  Link,
  Navigate,
  useNavigate,
} from "react-router-dom";

import {
  getMyAddresses,
} from "../services/addressService.js";

import {
  placeOrder,
} from "../services/orderService.js";

import {
  createRazorpayPaymentOrder,
  openRazorpayCheckout,
  verifyRazorpayPayment,
} from "../services/razorpayService.js";

import useAuthStore from "../store/authStore.js";
import useCartStore from "../store/cartStore.js";

import {
  formatCurrency,
} from "../utils/currency.js";

const FREE_SHIPPING_THRESHOLD =
  4999;

const STANDARD_SHIPPING_FEE =
  299;

const OBJECT_ID_PATTERN =
  /^[a-f\d]{24}$/i;

const PENDING_RAZORPAY_KEY =
  "elegance-pending-razorpay-order";

const initialForm = {
  fullName: "",
  email: "",
  phone: "",
  addressLine1: "",
  addressLine2: "",
  city: "",
  state: "",
  postalCode: "",
  country: "India",
  paymentMethod: "cod",
  customerNote: "",
};

function normalizeText(value) {
  return String(
    value || ""
  ).trim();
}

function getSavedAddressLine2(
  address
) {
  return [
    normalizeText(
      address?.addressLine2
    ),
    normalizeText(
      address?.landmark
    ),
  ]
    .filter(Boolean)
    .join(", ");
}

function getAddressLabelIcon(
  label
) {
  return String(
    label || ""
  ).toLowerCase() ===
    "work"
    ? BriefcaseBusiness
    : Home;
}

function validateCheckoutForm(
  form
) {
  const errors = {};

  if (
    normalizeText(
      form.fullName
    ).length < 3
  ) {
    errors.fullName =
      "Please enter your full name.";
  }

  const normalizedEmail =
    normalizeText(
      form.email
    ).toLowerCase();

  if (
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(
      normalizedEmail
    )
  ) {
    errors.email =
      "Please enter a valid email address.";
  }

  const phoneDigits =
    String(
      form.phone || ""
    ).replace(/\D/g, "");

  if (
    phoneDigits.length < 10 ||
    phoneDigits.length > 15
  ) {
    errors.phone =
      "Please enter a valid phone number.";
  }

  if (
    normalizeText(
      form.addressLine1
    ).length < 5
  ) {
    errors.addressLine1 =
      "Please enter your complete street address.";
  }

  if (
    !normalizeText(
      form.city
    )
  ) {
    errors.city =
      "City is required.";
  }

  if (
    !normalizeText(
      form.state
    )
  ) {
    errors.state =
      "State is required.";
  }

  const normalizedCountry =
    normalizeText(
      form.country
    ).toLowerCase();

  const normalizedPostalCode =
    normalizeText(
      form.postalCode
    );

  if (
    normalizedCountry ===
    "india"
  ) {
    if (
      !/^\d{6}$/.test(
        normalizedPostalCode
      )
    ) {
      errors.postalCode =
        "Enter a valid 6-digit PIN code.";
    }
  } else if (
    !normalizedPostalCode
  ) {
    errors.postalCode =
      "Postal code is required.";
  }

  if (
    !normalizedCountry
  ) {
    errors.country =
      "Country is required.";
  }

  return errors;
}

function validateCartItems(
  items
) {
  if (
    !Array.isArray(items) ||
    items.length === 0
  ) {
    return "Your shopping bag is empty.";
  }

  for (
    let index = 0;
    index < items.length;
    index += 1
  ) {
    const item =
      items[index];

    const productId =
      normalizeText(
        item?.productId
      );

    const variantId =
      normalizeText(
        item?.variantId
      );

    const quantity =
      Number(
        item?.quantity
      );

    if (
      !OBJECT_ID_PATTERN.test(
        productId
      )
    ) {
      return `Cart item ${
        index + 1
      } has an invalid product ID. Remove it and add the product again.`;
    }

    if (
      !OBJECT_ID_PATTERN.test(
        variantId
      )
    ) {
      return `Cart item ${
        index + 1
      } has an invalid variant ID. Remove it and add the product again.`;
    }

    if (
      !Number.isInteger(
        quantity
      ) ||
      quantity < 1
    ) {
      return `Cart item ${
        index + 1
      } has an invalid quantity.`;
    }
  }

  return "";
}

function createCartFingerprint(
  items
) {
  return items
    .map((item) => {
      return [
        normalizeText(
          item?.productId
        ),

        normalizeText(
          item?.variantId
        ),

        Number.parseInt(
          item?.quantity,
          10
        ) || 0,
      ].join(":");
    })
    .sort()
    .join("|");
}

function readPendingRazorpayOrder() {
  try {
    const raw =
      sessionStorage.getItem(
        PENDING_RAZORPAY_KEY
      );

    return raw
      ? JSON.parse(raw)
      : null;
  } catch {
    return null;
  }
}

function savePendingRazorpayOrder(
  value
) {
  sessionStorage.setItem(
    PENDING_RAZORPAY_KEY,
    JSON.stringify(
      value
    )
  );
}

function removePendingRazorpayOrder() {
  sessionStorage.removeItem(
    PENDING_RAZORPAY_KEY
  );
}

function CheckoutInput({
  label,
  name,
  value,
  onChange,
  error,
  type = "text",
  placeholder = "",
  autoComplete,
  inputMode,
  maxLength,
}) {
  return (
    <label className="block">
      <span className="text-sm font-semibold text-neutral-800">
        {label}
      </span>

      <input
        type={type}
        name={name}
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        autoComplete={
          autoComplete
        }
        inputMode={
          inputMode
        }
        maxLength={
          maxLength
        }
        aria-invalid={
          Boolean(error)
        }
        aria-describedby={
          error
            ? `${name}-error`
            : undefined
        }
        className={`mt-2 h-12 w-full border bg-white px-4 text-sm outline-none transition ${
          error
            ? "border-red-500 focus:border-red-700"
            : "border-neutral-300 focus:border-neutral-950"
        }`}
      />

      {error && (
        <span
          id={`${name}-error`}
          className="mt-2 block text-xs text-red-700"
        >
          {error}
        </span>
      )}
    </label>
  );
}

function Checkout() {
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

  const isAuthenticated =
    Boolean(
      token &&
        user
    );

  const items =
    useCartStore(
      (state) =>
        Array.isArray(
          state.items
        )
          ? state.items
          : []
    );

  const clearCart =
    useCartStore(
      (state) =>
        state.clearCart
    );

  const [
    form,
    setForm,
  ] = useState(
    initialForm
  );

  const [
    savedAddresses,
    setSavedAddresses,
  ] = useState([]);

  const [
    selectedAddressId,
    setSelectedAddressId,
  ] = useState("");

  const [
    addressStatus,
    setAddressStatus,
  ] = useState({
    loading: false,
    error: "",
  });

  const [
    errors,
    setErrors,
  ] = useState({});

  const [
    submitStatus,
    setSubmitStatus,
  ] = useState({
    loading: false,
    error: "",
  });

  const [
    pendingRazorpayOrder,
    setPendingRazorpayOrder,
  ] = useState(() =>
    readPendingRazorpayOrder()
  );

  /*
   * -------------------------------------------------------
   * LOAD SAVED CUSTOMER ADDRESSES
   * -------------------------------------------------------
   *
   * Guests continue to use the normal checkout form.
   *
   * Logged-in customers get their saved addresses and the
   * default address is applied automatically.
   *
   * We only copy the address into the checkout form. The
   * order still stores its own shipping-address snapshot.
   * -------------------------------------------------------
   */

  useEffect(() => {
    if (!isAuthenticated) {
      setSavedAddresses(
        []
      );

      setSelectedAddressId(
        ""
      );

      return;
    }

    let active = true;

    async function loadSavedAddresses() {
      setAddressStatus({
        loading: true,
        error: "",
      });

      try {
        const addresses =
          await getMyAddresses();

        if (!active) {
          return;
        }

        const safeAddresses =
          Array.isArray(
            addresses
          )
            ? addresses
            : [];

        setSavedAddresses(
          safeAddresses
        );

        const preferredAddress =
          safeAddresses.find(
            (address) =>
              address?.isDefault
          ) ||
          safeAddresses[0] ||
          null;

        if (
          preferredAddress
        ) {
          setSelectedAddressId(
            String(
              preferredAddress._id ||
                ""
            )
          );

          setForm(
            (
              currentForm
            ) => ({
              ...currentForm,

              fullName:
                normalizeText(
                  preferredAddress
                    .fullName
                ) ||
                normalizeText(
                  user?.name
                ) ||
                currentForm
                  .fullName,

              email:
                normalizeText(
                  currentForm.email
                ) ||
                normalizeText(
                  user?.email
                ).toLowerCase(),

              phone:
                normalizeText(
                  preferredAddress
                    .phone
                ) ||
                normalizeText(
                  user?.phone
                ) ||
                currentForm.phone,

              addressLine1:
                normalizeText(
                  preferredAddress
                    .addressLine1
                ),

              addressLine2:
                getSavedAddressLine2(
                  preferredAddress
                ),

              city:
                normalizeText(
                  preferredAddress
                    .city
                ),

              state:
                normalizeText(
                  preferredAddress
                    .state
                ),

              postalCode:
                normalizeText(
                  preferredAddress
                    .postalCode
                ),

              country:
                normalizeText(
                  preferredAddress
                    .country
                ) ||
                "India",
            })
          );
        } else {
          /*
           * No saved address yet:
           * prefill only known profile fields.
           */
          setForm(
            (
              currentForm
            ) => ({
              ...currentForm,

              fullName:
                normalizeText(
                  currentForm
                    .fullName
                ) ||
                normalizeText(
                  user?.name
                ),

              email:
                normalizeText(
                  currentForm
                    .email
                ) ||
                normalizeText(
                  user?.email
                ).toLowerCase(),

              phone:
                normalizeText(
                  currentForm.phone
                ) ||
                normalizeText(
                  user?.phone
                ),
            })
          );

          setSelectedAddressId(
            ""
          );
        }

        setAddressStatus({
          loading: false,
          error: "",
        });
      } catch (error) {
        if (!active) {
          return;
        }

        /*
         * Saved-address loading must never block checkout.
         * Customer can still enter the address manually.
         */
        setAddressStatus({
          loading: false,

          error:
            error?.message ||
            "Saved addresses could not be loaded.",
        });

        setForm(
          (
            currentForm
          ) => ({
            ...currentForm,

            fullName:
              normalizeText(
                currentForm
                  .fullName
              ) ||
              normalizeText(
                user?.name
              ),

            email:
              normalizeText(
                currentForm.email
              ) ||
              normalizeText(
                user?.email
              ).toLowerCase(),

            phone:
              normalizeText(
                currentForm.phone
              ) ||
              normalizeText(
                user?.phone
              ),
          })
        );
      }
    }

    loadSavedAddresses();

    return () => {
      active = false;
    };
  }, [
    isAuthenticated,
    user?._id,
    user?.email,
    user?.name,
    user?.phone,
  ]);

  const totals =
    useMemo(() => {
      const subtotal =
        items.reduce(
          (
            total,
            item
          ) => {
            const price =
              Number(
                item?.price
              );

            const quantity =
              Number(
                item?.quantity
              );

            const safePrice =
              Number.isFinite(
                price
              )
                ? price
                : 0;

            const safeQuantity =
              Number.isFinite(
                quantity
              )
                ? quantity
                : 0;

            return (
              total +
              safePrice *
                safeQuantity
            );
          },
          0
        );

      const shippingFee =
        subtotal >=
        FREE_SHIPPING_THRESHOLD
          ? 0
          : STANDARD_SHIPPING_FEE;

      return {
        subtotal,
        shippingFee,

        grandTotal:
          subtotal +
          shippingFee,
      };
    }, [items]);

  const totalQuantity =
    useMemo(
      () =>
        items.reduce(
          (
            total,
            item
          ) =>
            total +
            Number(
              item?.quantity ||
                0
            ),
          0
        ),
      [items]
    );

  if (
    items.length === 0 &&
    !submitStatus.loading
  ) {
    return (
      <Navigate
        to="/cart"
        replace
      />
    );
  }

  function handleChange(
    event
  ) {
    const {
      name,
      value,
    } = event.target;

    setForm(
      (
        currentForm
      ) => ({
        ...currentForm,
        [name]: value,
      })
    );

    /*
     * If a customer edits delivery fields after selecting
     * a saved address, the form becomes a one-off custom
     * shipping address for this order.
     *
     * Email, payment method and customer note do not
     * affect which saved delivery address is selected.
     */
    if (
      [
        "fullName",
        "phone",
        "addressLine1",
        "addressLine2",
        "city",
        "state",
        "postalCode",
        "country",
      ].includes(
        name
      )
    ) {
      setSelectedAddressId(
        ""
      );
    }

    setErrors(
      (
        currentErrors
      ) => ({
        ...currentErrors,
        [name]: "",
      })
    );

    setSubmitStatus(
      (
        currentStatus
      ) => ({
        ...currentStatus,
        error: "",
      })
    );
  }

  function handleSelectSavedAddress(
    address
  ) {
    if (
      !address?._id ||
      submitStatus.loading
    ) {
      return;
    }

    setSelectedAddressId(
      String(
        address._id
      )
    );

    setForm(
      (
        currentForm
      ) => ({
        ...currentForm,

        fullName:
          normalizeText(
            address.fullName
          ) ||
          normalizeText(
            user?.name
          ) ||
          currentForm.fullName,

        email:
          normalizeText(
            currentForm.email
          ) ||
          normalizeText(
            user?.email
          ).toLowerCase(),

        phone:
          normalizeText(
            address.phone
          ) ||
          normalizeText(
            user?.phone
          ) ||
          currentForm.phone,

        addressLine1:
          normalizeText(
            address.addressLine1
          ),

        addressLine2:
          getSavedAddressLine2(
            address
          ),

        city:
          normalizeText(
            address.city
          ),

        state:
          normalizeText(
            address.state
          ),

        postalCode:
          normalizeText(
            address.postalCode
          ),

        country:
          normalizeText(
            address.country
          ) ||
          "India",
      })
    );

    setErrors(
      (
        currentErrors
      ) => ({
        ...currentErrors,

        fullName: "",
        phone: "",
        addressLine1: "",
        addressLine2: "",
        city: "",
        state: "",
        postalCode: "",
        country: "",
      })
    );

    setSubmitStatus(
      (
        currentStatus
      ) => ({
        ...currentStatus,
        error: "",
      })
    );
  }

  function completeCheckout({
    order,
    trackingToken,
    paymentVerification =
      null,
  }) {
    sessionStorage.setItem(
      `elegance-order-token:${order.orderNumber}`,
      trackingToken
    );

    const successUrl =
      `/order-success/${encodeURIComponent(
        order.orderNumber
      )}?token=${encodeURIComponent(
        trackingToken
      )}`;

    navigate(
      successUrl,
      {
        replace: true,

        state: {
          order,
          trackingToken,
          paymentVerification,
        },
      }
    );

    window.setTimeout(
      () => {
        clearCart();
      },
      0
    );
  }

  async function processRazorpayPayment({
    order,
    trackingToken,
  }) {
    const gatewayData =
      await createRazorpayPaymentOrder({
        orderNumber:
          order.orderNumber,

        trackingToken,
      });

    if (
      gatewayData
        ?.alreadyPaid
    ) {
      removePendingRazorpayOrder();

      setPendingRazorpayOrder(
        null
      );

      completeCheckout({
        order: {
          ...order,

          payment: {
            ...order.payment,
            method:
              "razorpay",
            status:
              "paid",
          },
        },

        trackingToken,

        paymentVerification:
          gatewayData,
      });

      return;
    }

    const gatewayOrder =
      gatewayData
        ?.razorpayOrder;

    if (
      !gatewayData?.keyId ||
      !gatewayOrder?.id
    ) {
      throw new Error(
        "The server did not return a valid Razorpay order."
      );
    }

    const paymentResult =
      await openRazorpayCheckout({
        key:
          gatewayData.keyId,

        amount:
          gatewayOrder.amount,

        currency:
          gatewayOrder
            .currency ||
          "INR",

        orderId:
          gatewayOrder.id,

        businessName:
          "ÉLÉGANCE",

        description:
          `Order ${order.orderNumber}`,

        customer: {
          name:
            normalizeText(
              form.fullName
            ),

          email:
            normalizeText(
              form.email
            ).toLowerCase(),

          contact:
            normalizeText(
              form.phone
            ),
        },

        notes: {
          localOrderNumber:
            order.orderNumber,
        },
      });

    const verification =
      await verifyRazorpayPayment({
        orderNumber:
          order.orderNumber,

        trackingToken,

        razorpayPaymentId:
          paymentResult
            .razorpay_payment_id,

        razorpayOrderId:
          paymentResult
            .razorpay_order_id,

        razorpaySignature:
          paymentResult
            .razorpay_signature,
      });

    removePendingRazorpayOrder();

    setPendingRazorpayOrder(
      null
    );

    completeCheckout({
      order: {
        ...order,

        payment: {
          ...order.payment,

          method:
            "razorpay",

          status:
            "paid",

          transactionId:
            verification
              ?.payment
              ?.transactionId ||
            paymentResult
              .razorpay_payment_id,
        },
      },

      trackingToken,

      paymentVerification:
        verification,
    });
  }

  async function handleSubmit(
    event
  ) {
    event.preventDefault();

    if (
      submitStatus.loading
    ) {
      return;
    }

    const validationErrors =
      validateCheckoutForm(
        form
      );

    if (
      Object.keys(
        validationErrors
      ).length > 0
    ) {
      setErrors(
        validationErrors
      );

      const firstErrorField =
        Object.keys(
          validationErrors
        )[0];

      document
        .querySelector(
          `[name="${firstErrorField}"]`
        )
        ?.focus();

      return;
    }

    const cartError =
      validateCartItems(
        items
      );

    if (cartError) {
      setSubmitStatus({
        loading: false,
        error:
          cartError,
      });

      return;
    }

    setSubmitStatus({
      loading: true,
      error: "",
    });

    try {
      const cartFingerprint =
        createCartFingerprint(
          items
        );

      let order =
        null;

      let trackingToken =
        "";

      const reusablePendingOrder =
        form.paymentMethod ===
          "razorpay" &&
        pendingRazorpayOrder
          ?.fingerprint ===
          cartFingerprint &&
        pendingRazorpayOrder
          ?.order
          ?.orderNumber &&
        pendingRazorpayOrder
          ?.trackingToken;

      if (
        reusablePendingOrder
      ) {
        order =
          pendingRazorpayOrder
            .order;

        trackingToken =
          pendingRazorpayOrder
            .trackingToken;
      } else {
        const orderData = {
          items:
            items.map(
              (item) => ({
                productId:
                  normalizeText(
                    item.productId
                  ),

                variantId:
                  normalizeText(
                    item.variantId
                  ),

                quantity:
                  Number.parseInt(
                    item.quantity,
                    10
                  ),
              })
            ),

          shippingAddress: {
            fullName:
              normalizeText(
                form.fullName
              ),

            email:
              normalizeText(
                form.email
              ).toLowerCase(),

            phone:
              normalizeText(
                form.phone
              ),

            addressLine1:
              normalizeText(
                form.addressLine1
              ),

            addressLine2:
              normalizeText(
                form.addressLine2
              ),

            city:
              normalizeText(
                form.city
              ),

            state:
              normalizeText(
                form.state
              ),

            postalCode:
              normalizeText(
                form.postalCode
              ),

            country:
              normalizeText(
                form.country
              ) || "India",
          },

          paymentMethod:
            form.paymentMethod,

          customerNote:
            normalizeText(
              form.customerNote
            ),
        };

        const result =
          await placeOrder(
            orderData
          );

        order =
          result?.order;

        trackingToken =
          result
            ?.trackingToken;

        if (!order) {
          throw new Error(
            "The server did not return an order."
          );
        }

        if (
          !order.orderNumber
        ) {
          throw new Error(
            "The server did not return an order number."
          );
        }

        if (
          !trackingToken
        ) {
          throw new Error(
            "The server did not return a tracking token."
          );
        }

        sessionStorage.setItem(
          `elegance-order-token:${order.orderNumber}`,
          trackingToken
        );

        if (
          form.paymentMethod ===
          "razorpay"
        ) {
          const pendingOrder = {
            fingerprint:
              cartFingerprint,

            order,
            trackingToken,
          };

          savePendingRazorpayOrder(
            pendingOrder
          );

          setPendingRazorpayOrder(
            pendingOrder
          );
        }
      }

      if (
        form.paymentMethod ===
        "cod"
      ) {
        completeCheckout({
          order,
          trackingToken,
        });

        return;
      }

      await processRazorpayPayment({
        order,
        trackingToken,
      });
    } catch (error) {
      console.error(
        "Checkout failed:",
        error
      );
      if(
        error?.status === 409 &&
        form.paymentMethod === 
        "razorpay"
      ){
        removePendingRazorpayOrder();
        setPendingRazorpayOrder(
          null
        );
      }

      setSubmitStatus({
        loading: false,

        error:
          error.response
            ?.data
            ?.message ||
          error.message ||
          "Your order or payment could not be completed.",
      });
    }
  }

  return (
    <main className="min-h-screen bg-stone-50 px-6 py-12 lg:px-8 lg:py-16">
      <div className="mx-auto max-w-7xl">
        <header className="border-b border-neutral-200 pb-8">
          <Link
            to="/cart"
            className="inline-flex items-center gap-2 text-sm font-semibold text-neutral-600 transition hover:text-neutral-950"
          >
            <ArrowLeft
              size={17}
            />

            Return to shopping bag
          </Link>

          <p className="mt-8 text-xs tracking-[0.3em] text-amber-700">
            SECURE CHECKOUT
          </p>

          <h1 className="mt-4 font-serif text-4xl text-neutral-950 sm:text-5xl">
            Complete your order
          </h1>

          <p className="mt-4 max-w-2xl leading-7 text-neutral-600">
            Enter your delivery details and review your selected pieces before placing the order.
          </p>
        </header>

        <form
          onSubmit={
            handleSubmit
          }
          className="mt-10 grid gap-10 lg:grid-cols-[1fr_390px]"
        >
          <div className="space-y-8">
            <section className="border border-neutral-200 bg-white p-6 sm:p-8">
              <div className="flex items-center gap-3">
                <MapPin
                  size={21}
                  className="text-amber-700"
                />

                <div>
                  <p className="text-xs tracking-[0.18em] text-neutral-400">
                    STEP 1
                  </p>

                  <h2 className="mt-1 font-serif text-2xl text-neutral-950">
                    Delivery information
                  </h2>
                </div>
              </div>

              {isAuthenticated && (
                <div className="mt-8 border-b border-neutral-200 pb-8">
                  <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                    <div>
                      <p className="text-sm font-semibold text-neutral-950">
                        Saved delivery addresses
                      </p>

                      <p className="mt-1 text-xs leading-5 text-neutral-500">
                        Choose a saved address or edit the delivery form for this order only.
                      </p>
                    </div>

                    <Link
                      to="/account/addresses"
                      className="text-sm font-semibold text-amber-700 transition hover:text-amber-900"
                    >
                      Manage addresses
                    </Link>
                  </div>

                  {addressStatus.loading ? (
                    <div className="mt-5 flex items-center gap-3 border border-neutral-200 bg-stone-50 p-4 text-sm text-neutral-600">
                      <LoaderCircle
                        size={17}
                        className="animate-spin"
                      />

                      Loading your saved addresses...
                    </div>
                  ) : addressStatus.error ? (
                    <div className="mt-5 flex items-start gap-3 border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
                      <CircleAlert
                        size={18}
                        className="mt-0.5 shrink-0"
                      />

                      <div>
                        <p className="font-semibold">
                          Saved addresses are unavailable
                        </p>

                        <p className="mt-1 leading-6">
                          {addressStatus.error} You can still enter your delivery details manually below.
                        </p>
                      </div>
                    </div>
                  ) : savedAddresses.length > 0 ? (
                    <>
                      <div className="mt-5 grid gap-3 sm:grid-cols-2">
                        {savedAddresses.map(
                          (address) => {
                            const AddressIcon =
                              getAddressLabelIcon(
                                address?.label
                              );

                            const addressId =
                              String(
                                address?._id ||
                                  ""
                              );

                            const selected =
                              selectedAddressId ===
                              addressId;

                            return (
                              <button
                                key={
                                  addressId
                                }
                                type="button"
                                onClick={() =>
                                  handleSelectSavedAddress(
                                    address
                                  )
                                }
                                disabled={
                                  submitStatus.loading
                                }
                                className={`relative text-left border-2 p-4 transition disabled:cursor-not-allowed disabled:opacity-60 ${
                                  selected
                                    ? "border-neutral-950 bg-stone-50"
                                    : "border-neutral-200 bg-white hover:border-neutral-400"
                                }`}
                              >
                                <div className="flex items-start gap-3">
                                  <AddressIcon
                                    size={18}
                                    className="mt-0.5 shrink-0 text-amber-700"
                                  />

                                  <div className="min-w-0 flex-1">
                                    <div className="flex flex-wrap items-center gap-2">
                                      <span className="text-xs font-bold uppercase tracking-wider text-neutral-500">
                                        {address?.label ||
                                          "Address"}
                                      </span>

                                      {address?.isDefault && (
                                        <span className="bg-amber-100 px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-amber-900">
                                          Default
                                        </span>
                                      )}
                                    </div>

                                    <p className="mt-3 font-semibold text-neutral-950">
                                      {address?.fullName}
                                    </p>

                                    <p className="mt-1 text-xs leading-5 text-neutral-600">
                                      {address?.addressLine1}

                                      {address?.addressLine2
                                        ? `, ${address.addressLine2}`
                                        : ""}

                                      {address?.landmark
                                        ? `, ${address.landmark}`
                                        : ""}
                                    </p>

                                    <p className="mt-1 text-xs text-neutral-600">
                                      {address?.city},{" "}
                                      {address?.state}{" "}
                                      {address?.postalCode}
                                    </p>
                                  </div>

                                  {selected && (
                                    <CheckCircle2
                                      size={19}
                                      className="shrink-0 text-emerald-700"
                                    />
                                  )}
                                </div>
                              </button>
                            );
                          }
                        )}
                      </div>

                      {!selectedAddressId && (
                        <div className="mt-4 border border-blue-200 bg-blue-50 p-3 text-xs leading-5 text-blue-800">
                          You changed the delivery details below. These edits apply only to this order and do not modify your saved address.
                        </div>
                      )}
                    </>
                  ) : (
                    <div className="mt-5 flex flex-col justify-between gap-4 border border-neutral-200 bg-stone-50 p-4 sm:flex-row sm:items-center">
                      <div>
                        <p className="text-sm font-semibold text-neutral-950">
                          No saved addresses yet
                        </p>

                        <p className="mt-1 text-xs leading-5 text-neutral-500">
                          Enter your address below, or save one in your account for future checkouts.
                        </p>
                      </div>

                      <Link
                        to="/account/addresses"
                        className="shrink-0 border border-neutral-300 bg-white px-4 py-2.5 text-center text-xs font-semibold transition hover:border-neutral-950"
                      >
                        Add saved address
                      </Link>
                    </div>
                  )}
                </div>
              )}

              <div className="mt-8 grid gap-6 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <CheckoutInput
                    label="Full name"
                    name="fullName"
                    value={
                      form.fullName
                    }
                    onChange={
                      handleChange
                    }
                    error={
                      errors.fullName
                    }
                    placeholder="Gulam Rasool"
                    autoComplete="name"
                  />
                </div>

                <CheckoutInput
                  label="Email address"
                  name="email"
                  type="email"
                  value={
                    form.email
                  }
                  onChange={
                    handleChange
                  }
                  error={
                    errors.email
                  }
                  placeholder="name@example.com"
                  autoComplete="email"
                />

                <CheckoutInput
                  label="Phone number"
                  name="phone"
                  type="tel"
                  value={
                    form.phone
                  }
                  onChange={
                    handleChange
                  }
                  error={
                    errors.phone
                  }
                  placeholder="+91 98765 43210"
                  autoComplete="tel"
                  inputMode="tel"
                />

                <div className="sm:col-span-2">
                  <CheckoutInput
                    label="Address"
                    name="addressLine1"
                    value={
                      form.addressLine1
                    }
                    onChange={
                      handleChange
                    }
                    error={
                      errors.addressLine1
                    }
                    placeholder="House number, street and locality"
                    autoComplete="address-line1"
                  />
                </div>

                <div className="sm:col-span-2">
                  <CheckoutInput
                    label="Apartment, landmark or nearby location (optional)"
                    name="addressLine2"
                    value={
                      form.addressLine2
                    }
                    onChange={
                      handleChange
                    }
                    placeholder="Apartment, landmark, floor"
                    autoComplete="address-line2"
                  />
                </div>

                <CheckoutInput
                  label="City"
                  name="city"
                  value={
                    form.city
                  }
                  onChange={
                    handleChange
                  }
                  error={
                    errors.city
                  }
                  placeholder="Your city"
                  autoComplete="address-level2"
                />

                <CheckoutInput
                  label="State"
                  name="state"
                  value={
                    form.state
                  }
                  onChange={
                    handleChange
                  }
                  error={
                    errors.state
                  }
                  placeholder="Your state"
                  autoComplete="address-level1"
                />

                <CheckoutInput
                  label={
                    normalizeText(
                      form.country
                    ).toLowerCase() ===
                    "india"
                      ? "PIN code"
                      : "Postal code"
                  }
                  name="postalCode"
                  value={
                    form.postalCode
                  }
                  onChange={
                    handleChange
                  }
                  error={
                    errors.postalCode
                  }
                  placeholder={
                    normalizeText(
                      form.country
                    ).toLowerCase() ===
                    "india"
                      ? "6-digit PIN code"
                      : "Postal code"
                  }
                  autoComplete="postal-code"
                  inputMode={
                    normalizeText(
                      form.country
                    ).toLowerCase() ===
                    "india"
                      ? "numeric"
                      : "text"
                  }
                  maxLength={
                    normalizeText(
                      form.country
                    ).toLowerCase() ===
                    "india"
                      ? 6
                      : undefined
                  }
                />

                <CheckoutInput
                  label="Country"
                  name="country"
                  value={
                    form.country
                  }
                  onChange={
                    handleChange
                  }
                  error={
                    errors.country
                  }
                  autoComplete="country-name"
                />
              </div>
            </section>

            <section className="border border-neutral-200 bg-white p-6 sm:p-8">
              <div className="flex items-center gap-3">
                <CreditCard
                  size={21}
                  className="text-amber-700"
                />

                <div>
                  <p className="text-xs tracking-[0.18em] text-neutral-400">
                    STEP 2
                  </p>

                  <h2 className="mt-1 font-serif text-2xl text-neutral-950">
                    Payment method
                  </h2>
                </div>
              </div>

              <div className="mt-8 grid gap-4">
                <label
                  className={`flex cursor-pointer items-start gap-4 border-2 p-5 transition ${
                    form.paymentMethod ===
                    "cod"
                      ? "border-neutral-950 bg-stone-50"
                      : "border-neutral-200 bg-white hover:border-neutral-400"
                  }`}
                >
                  <input
                    type="radio"
                    name="paymentMethod"
                    value="cod"
                    checked={
                      form.paymentMethod ===
                      "cod"
                    }
                    onChange={
                      handleChange
                    }
                    className="mt-1"
                  />

                  <div>
                    <p className="font-semibold text-neutral-950">
                      Cash on Delivery
                    </p>

                    <p className="mt-2 text-sm leading-6 text-neutral-600">
                      Pay when your order arrives at the delivery address.
                    </p>
                  </div>

                  {form.paymentMethod ===
                    "cod" && (
                    <CheckCircle2
                      size={20}
                      className="ml-auto text-emerald-700"
                    />
                  )}
                </label>

                <label
                  className={`flex cursor-pointer items-start gap-4 border-2 p-5 transition ${
                    form.paymentMethod ===
                    "razorpay"
                      ? "border-neutral-950 bg-stone-50"
                      : "border-neutral-200 bg-white hover:border-neutral-400"
                  }`}
                >
                  <input
                    type="radio"
                    name="paymentMethod"
                    value="razorpay"
                    checked={
                      form.paymentMethod ===
                      "razorpay"
                    }
                    onChange={
                      handleChange
                    }
                    className="mt-1"
                  />

                  <CreditCard
                    size={20}
                    className="mt-0.5 shrink-0 text-amber-700"
                  />

                  <div>
                    <p className="font-semibold text-neutral-950">
                      Secure online payment
                    </p>

                    <p className="mt-2 text-sm leading-6 text-neutral-600">
                      Pay securely using Razorpay with UPI, cards, netbanking or supported wallets.
                    </p>
                  </div>

                  {form.paymentMethod ===
                    "razorpay" && (
                    <CheckCircle2
                      size={20}
                      className="ml-auto shrink-0 text-emerald-700"
                    />
                  )}
                </label>

                {form.paymentMethod ===
                  "razorpay" &&
                  pendingRazorpayOrder && (
                    <div className="border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
                      Your order has already been created. The button below will retry payment without creating another order.
                    </div>
                  )}
              </div>
            </section>

            <section className="border border-neutral-200 bg-white p-6 sm:p-8">
              <h2 className="font-serif text-2xl text-neutral-950">
                Delivery note
              </h2>

              <p className="mt-2 text-sm text-neutral-500">
                Optional instructions for your delivery.
              </p>

              <textarea
                name="customerNote"
                value={
                  form.customerNote
                }
                onChange={
                  handleChange
                }
                maxLength={500}
                rows={4}
                placeholder="For example: Please call before delivery."
                className="mt-5 w-full resize-none border border-neutral-300 p-4 text-sm outline-none focus:border-neutral-950"
              />

              <p className="mt-2 text-right text-xs text-neutral-400">
                {
                  form.customerNote
                    .length
                }
                /500
              </p>
            </section>
          </div>

          <aside className="h-fit border border-neutral-200 bg-white p-6 lg:sticky lg:top-28">
            <p className="text-xs tracking-[0.25em] text-amber-700">
              ORDER SUMMARY
            </p>

            <h2 className="mt-4 font-serif text-3xl text-neutral-950">
              {totalQuantity}{" "}
              {totalQuantity === 1
                ? "selected piece"
                : "selected pieces"}
            </h2>

            <div className="mt-7 max-h-[340px] space-y-5 overflow-y-auto pr-2">
              {items.map(
                (
                  item,
                  index
                ) => {
                  const itemQuantity =
                    Number(
                      item?.quantity ||
                        0
                    );

                  const itemPrice =
                    Number(
                      item?.price ||
                        0
                    );

                  const itemKey =
                    item.cartKey ||
                    `${item.productId}-${item.variantId}-${index}`;

                  return (
                    <article
                      key={
                        itemKey
                      }
                      className="grid grid-cols-[72px_1fr] gap-4"
                    >
                      <div className="aspect-[3/4] overflow-hidden bg-neutral-200">
                        {item.image ? (
                          <img
                            src={
                              item.image
                            }
                            alt={
                              item.name ||
                              "Product"
                            }
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center text-neutral-400">
                            <ImageOff
                              size={22}
                            />
                          </div>
                        )}
                      </div>

                      <div>
                        <p className="text-sm font-semibold text-neutral-950">
                          {item.name ||
                            "Product"}
                        </p>

                        <p className="mt-1 text-xs text-neutral-500">
                          {item.color
                            ?.name ||
                            "Default colour"}
                          {" · "}

                          {item.size ||
                            "One size"}

                          {" · Qty "}

                          {
                            itemQuantity
                          }
                        </p>

                        <p className="mt-2 text-sm font-semibold">
                          {formatCurrency(
                            itemPrice *
                              itemQuantity
                          )}
                        </p>
                      </div>
                    </article>
                  );
                }
              )}
            </div>

            <div className="mt-7 space-y-4 border-t border-neutral-200 pt-6 text-sm">
              <div className="flex justify-between gap-5">
                <span className="text-neutral-600">
                  Subtotal
                </span>

                <span className="font-semibold">
                  {formatCurrency(
                    totals.subtotal
                  )}
                </span>
              </div>

              <div className="flex justify-between gap-5">
                <span className="text-neutral-600">
                  Shipping
                </span>

                <span className="font-semibold">
                  {totals.shippingFee ===
                  0
                    ? "Complimentary"
                    : formatCurrency(
                        totals.shippingFee
                      )}
                </span>
              </div>

              <div className="flex justify-between gap-5">
                <span className="text-neutral-600">
                  Taxes
                </span>

                <span className="text-neutral-500">
                  Included
                </span>
              </div>
            </div>

            <div className="mt-6 flex items-center justify-between border-t border-neutral-200 pt-6">
              <span className="font-semibold">
                Grand total
              </span>

              <span className="text-2xl font-semibold">
                {formatCurrency(
                  totals.grandTotal
                )}
              </span>
            </div>

            {submitStatus.error && (
              <div
                role="alert"
                className="mt-6 flex items-start gap-3 border border-red-200 bg-red-50 p-4 text-sm text-red-800"
              >
                <CircleAlert
                  size={19}
                  className="mt-0.5 shrink-0"
                />

                <p>
                  {
                    submitStatus.error
                  }
                </p>
              </div>
            )}

            <button
              type="submit"
              disabled={
                submitStatus.loading
              }
              className="mt-7 flex w-full items-center justify-center gap-3 bg-neutral-950 px-6 py-4 text-sm font-semibold tracking-wide text-white transition hover:bg-amber-800 disabled:cursor-not-allowed disabled:bg-neutral-400"
            >
              {submitStatus.loading ? (
                <>
                  <LoaderCircle
                    size={18}
                    className="animate-spin"
                  />

                  {form.paymentMethod ===
                  "razorpay"
                    ? "Opening secure payment..."
                    : "Placing order..."}
                </>
              ) : (
                <>
                  <LockKeyhole
                    size={18}
                  />

                  {form.paymentMethod ===
                  "razorpay"
                    ? pendingRazorpayOrder
                      ? "Retry online payment"
                      : "Pay securely with Razorpay"
                    : "Place Cash on Delivery order"}
                </>
              )}
            </button>

            <div className="mt-6 space-y-4 border-t border-neutral-200 pt-6">
              <div className="flex items-center gap-3 text-xs text-neutral-600">
                <ShieldCheck
                  size={17}
                  className="text-amber-700"
                />

                Server-verified prices and stock
              </div>

              <div className="flex items-center gap-3 text-xs text-neutral-600">
                <PackageCheck
                  size={17}
                  className="text-amber-700"
                />

                Exact colour, size and SKU
              </div>

              <div className="flex items-center gap-3 text-xs text-neutral-600">
                <Truck
                  size={17}
                  className="text-amber-700"
                />

                Complimentary shipping above ₹4,999
              </div>
            </div>
          </aside>
        </form>
      </div>
    </main>
  );
}

export default Checkout;