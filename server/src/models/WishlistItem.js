import mongoose from "mongoose";

const {
  Schema,
  model,
} = mongoose;

const wishlistItemSchema =
  new Schema(
    {
      user: {
        type:
          Schema.Types.ObjectId,

        ref: "User",

        required: true,

        index: true,
      },

      product: {
        type:
          Schema.Types.ObjectId,

        ref: "Product",

        required: true,

        index: true,
      },
    },
    {
      timestamps: true,
    }
  );

/*
 * One customer can save
 * one product only once.
 */
wishlistItemSchema.index(
  {
    user: 1,
    product: 1,
  },
  {
    unique: true,
  }
);

/*
 * Fast "newest wishlist items"
 * query for one customer.
 */
wishlistItemSchema.index({
  user: 1,
  createdAt: -1,
});

const WishlistItem =
  model(
    "WishlistItem",
    wishlistItemSchema
  );

export default WishlistItem;