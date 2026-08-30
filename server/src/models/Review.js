import mongoose from "mongoose";

const {
  Schema,
  model,
} = mongoose;

const REVIEW_STATUSES = [
  "published",
  "hidden",
];

const reviewSchema =
  new Schema(
    {
      product: {
        type:
          Schema.Types.ObjectId,

        ref: "Product",

        required: true,

        index: true,
      },

      user: {
        type:
          Schema.Types.ObjectId,

        ref: "User",

        required: true,

        index: true,
      },

      purchaseOrder: {
        type:
          Schema.Types.ObjectId,

        ref: "Order",

        default: null,
      },

      orderNumber: {
        type: String,

        trim: true,

        default: "",
      },

      rating: {
        type: Number,

        required: true,

        min: 1,

        max: 5,
      },

      title: {
        type: String,

        trim: true,

        maxlength: 120,

        default: "",
      },

      comment: {
        type: String,

        required: true,

        trim: true,

        minlength: 10,

        maxlength: 1500,
      },

      verifiedPurchase: {
        type: Boolean,

        default: false,

        index: true,
      },

      status: {
        type: String,

        enum:
          REVIEW_STATUSES,

        default:
          "published",

        index: true,
      },
    },
    {
      timestamps: true,
    }
  );

/*
 * One customer can review
 * one product only once.
 */
reviewSchema.index(
  {
    user: 1,
    product: 1,
  },
  {
    unique: true,
  }
);

reviewSchema.index({
  product: 1,
  status: 1,
  createdAt: -1,
});

reviewSchema.index({
  product: 1,
  status: 1,
  rating: 1,
});

const Review =
  mongoose.models.Review ||
  model(
    "Review",
    reviewSchema
  );

export default Review;