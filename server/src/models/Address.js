import mongoose from "mongoose";

/*
 * =====================================================
 * ADDRESS LABELS
 * =====================================================
 */

const ADDRESS_LABELS = [
  "home",
  "work",
  "other",
];

/*
 * =====================================================
 * ADDRESS SCHEMA
 * =====================================================
 */

const addressSchema =
  new mongoose.Schema(
    {
      /*
       * Customer who owns
       * this saved address.
       */
      user: {
        type:
          mongoose.Schema.Types
            .ObjectId,

        ref: "User",

        required: true,

        index: true,
      },

      /*
       * Home / Work / Other
       */
      label: {
        type: String,

        enum:
          ADDRESS_LABELS,

        default:
          "home",

        lowercase: true,

        trim: true,
      },

      /*
       * Recipient name.
       */
      fullName: {
        type: String,

        required: [
          true,
          "Full name is required.",
        ],

        trim: true,

        minlength: [
          2,
          "Full name must contain at least 2 characters.",
        ],

        maxlength: [
          80,
          "Full name cannot exceed 80 characters.",
        ],
      },

      /*
       * Delivery phone number.
       */
      phone: {
        type: String,

        required: [
          true,
          "Phone number is required.",
        ],

        trim: true,

        maxlength: [
          25,
          "Phone number is too long.",
        ],
      },

      /*
       * Main delivery address.
       */
      addressLine1: {
        type: String,

        required: [
          true,
          "Address line 1 is required.",
        ],

        trim: true,

        maxlength: [
          180,
          "Address line 1 cannot exceed 180 characters.",
        ],
      },

      /*
       * Apartment / floor /
       * building etc.
       */
      addressLine2: {
        type: String,

        default: "",

        trim: true,

        maxlength: [
          180,
          "Address line 2 cannot exceed 180 characters.",
        ],
      },

      /*
       * Optional landmark.
       */
      landmark: {
        type: String,

        default: "",

        trim: true,

        maxlength: [
          120,
          "Landmark cannot exceed 120 characters.",
        ],
      },

      city: {
        type: String,

        required: [
          true,
          "City is required.",
        ],

        trim: true,

        maxlength: [
          80,
          "City cannot exceed 80 characters.",
        ],
      },

      state: {
        type: String,

        required: [
          true,
          "State is required.",
        ],

        trim: true,

        maxlength: [
          80,
          "State cannot exceed 80 characters.",
        ],
      },

      postalCode: {
        type: String,

        required: [
          true,
          "Postal code is required.",
        ],

        trim: true,

        maxlength: [
          20,
          "Postal code cannot exceed 20 characters.",
        ],
      },

      country: {
        type: String,

        required: [
          true,
          "Country is required.",
        ],

        default:
          "India",

        trim: true,

        maxlength: [
          80,
          "Country cannot exceed 80 characters.",
        ],
      },

      /*
       * Only one saved address
       * should normally be default
       * for a customer.
       */
      isDefault: {
        type: Boolean,

        default: false,

        index: true,
      },
    },
    {
      timestamps: true,
    }
  );

/*
 * =====================================================
 * NORMALIZATION
 * =====================================================
 */

addressSchema.pre(
  "validate",
  function normalizeAddress() {
    if (this.label) {
      this.label =
        String(
          this.label
        )
          .trim()
          .toLowerCase();
    }

    if (this.fullName) {
      this.fullName =
        String(
          this.fullName
        ).trim();
    }

    if (this.phone) {
      this.phone =
        String(
          this.phone
        ).trim();
    }

    if (this.addressLine1) {
      this.addressLine1 =
        String(
          this.addressLine1
        ).trim();
    }

    if (this.addressLine2) {
      this.addressLine2 =
        String(
          this.addressLine2
        ).trim();
    }

    if (this.landmark) {
      this.landmark =
        String(
          this.landmark
        ).trim();
    }

    if (this.city) {
      this.city =
        String(
          this.city
        ).trim();
    }

    if (this.state) {
      this.state =
        String(
          this.state
        ).trim();
    }

    if (this.postalCode) {
      this.postalCode =
        String(
          this.postalCode
        ).trim();
    }

    if (this.country) {
      this.country =
        String(
          this.country
        ).trim();
    }
  }
);

/*
 * =====================================================
 * INDEX
 * =====================================================
 */

addressSchema.index({
  user: 1,
  isDefault: -1,
  updatedAt: -1,
});

/*
 * =====================================================
 * MODEL
 * =====================================================
 *
 * IMPORTANT:
 *
 * Keep mongoose.model attached to mongoose.
 *
 * Do NOT do:
 *
 * const { model } = mongoose;
 * model(...)
 */

const Address =
  mongoose.models.Address ||
  mongoose.model(
    "Address",
    addressSchema
  );

export default Address;