import bcrypt from "bcryptjs";
import mongoose from "mongoose";

const {
  Schema,
  model,
} = mongoose;

/*
 * =====================================================
 * USER SCHEMA
 * =====================================================
 */

const userSchema =
  new Schema(
    {
      name: {
        type: String,

        required: [
          true,
          "Name is required.",
        ],

        trim: true,

        minlength: [
          2,
          "Name must contain at least 2 characters.",
        ],

        maxlength: [
          80,
          "Name cannot exceed 80 characters.",
        ],
      },

      email: {
        type: String,

        required: [
          true,
          "Email is required.",
        ],

        unique: true,

        lowercase: true,

        trim: true,

        maxlength: [
          150,
          "Email cannot exceed 150 characters.",
        ],

        validate: {
          validator(value) {
            return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(
              value
            );
          },

          message:
            "Please provide a valid email address.",
        },
      },

      password: {
        type: String,

        required: [
          true,
          "Password is required.",
        ],

        minlength: [
          8,
          "Password must contain at least 8 characters.",
        ],

        /*
         * Password must never be returned
         * automatically from normal queries.
         */
        select: false,
      },

      role: {
        type: String,

        enum: [
          "customer",
          "admin",
        ],

        default:
          "customer",

        index: true,
      },

      /*
       * Optional customer phone number.
       *
       * Stored as text because:
       * +91...
       * spaces
       * hyphens
       * brackets
       *
       * may be valid formatting.
       */
      phone: {
        type: String,

        trim: true,

        default: "",

        maxlength: [
          25,
          "Phone number is too long.",
        ],
      },

      isActive: {
        type: Boolean,

        default: true,

        index: true,
      },

      isEmailVerified: {
        type: Boolean,

        default: false,
      },

      lastLoginAt: {
        type: Date,

        default: null,
      },

      passwordChangedAt: {
        type: Date,

        default: null,
      },
    },
    {
      timestamps: true,

      toJSON: {
        virtuals: true,

        transform(
          document,
          returnedObject
        ) {
          delete returnedObject
            .password;

          delete returnedObject
            .__v;

          return returnedObject;
        },
      },

      toObject: {
        virtuals: true,
      },
    }
  );

/*
 * =====================================================
 * NORMALIZE USER DATA
 * =====================================================
 */

userSchema.pre(
  "validate",
  function normalizeUser() {
    if (this.name) {
      this.name =
        String(
          this.name
        ).trim();
    }

    if (this.email) {
      this.email =
        String(
          this.email
        )
          .trim()
          .toLowerCase();
    }

    if (this.phone) {
      this.phone =
        String(
          this.phone
        ).trim();
    }
  }
);

/*
 * =====================================================
 * PASSWORD HASHING
 * =====================================================
 */

userSchema.pre(
  "save",
  async function hashPassword() {
    if (
      !this.isModified(
        "password"
      )
    ) {
      return;
    }

    this.password =
      await bcrypt.hash(
        this.password,
        12
      );

    /*
     * New accounts don't need
     * passwordChangedAt.
     *
     * Existing users do.
     */
    if (!this.isNew) {
      this.passwordChangedAt =
        new Date(
          Date.now() -
            1000
        );
    }
  }
);

/*
 * =====================================================
 * PASSWORD COMPARISON
 * =====================================================
 */

userSchema.methods
  .comparePassword =
  async function comparePassword(
    candidatePassword
  ) {
    if (
      !candidatePassword ||
      !this.password
    ) {
      return false;
    }

    return bcrypt.compare(
      candidatePassword,
      this.password
    );
  };

/*
 * Compatibility alias.
 */

userSchema.methods
  .matchPassword =
  async function matchPassword(
    candidatePassword
  ) {
    return this.comparePassword(
      candidatePassword
    );
  };

/*
 * =====================================================
 * JWT PASSWORD INVALIDATION CHECK
 * =====================================================
 */

userSchema.methods
  .changedPasswordAfter =
  function changedPasswordAfter(
    jwtIssuedAt
  ) {
    if (
      !this.passwordChangedAt
    ) {
      return false;
    }

    const changedTimestamp =
      Math.floor(
        this.passwordChangedAt
          .getTime() /
          1000
      );

    return (
      changedTimestamp >
      jwtIssuedAt
    );
  };

/*
 * =====================================================
 * USER → ORDERS VIRTUAL
 * =====================================================
 */

userSchema.virtual(
  "orders",
  {
    ref: "Order",

    localField:
      "_id",

    foreignField:
      "customer.user",

    justOne: false,
  }
);

/*
 * =====================================================
 * MODEL
 * =====================================================
 */

const User =
  mongoose.models.User ||
  model(
    "User",
    userSchema
  );

export default User;