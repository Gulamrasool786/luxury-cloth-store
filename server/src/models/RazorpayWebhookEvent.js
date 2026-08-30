import mongoose from "mongoose";

const razorpayWebhookEventSchema =
  new mongoose.Schema(
    {
      eventId: {
        type:
          String,

        required:
          true,

        unique:
          true,

        trim:
          true,
      },

      eventName: {
        type:
          String,

        required:
          true,

        trim:
          true,

        index:
          true,
      },

      entityId: {
        type:
          String,

        trim:
          true,

        default:
          "",

        index:
          true,
      },

      status: {
        type:
          String,

        enum: [
          "processing",
          "processed",
          "failed",
        ],

        default:
          "processing",

        index:
          true,
      },

      attempts: {
        type:
          Number,

        default:
          1,

        min:
          1,
      },

      errorMessage: {
        type:
          String,

        trim:
          true,

        maxlength:
          1000,

        default:
          "",
      },

      processedAt: {
        type:
          Date,

        default:
          null,
      },

      payloadCreatedAt: {
        type:
          Date,

        default:
          null,
      },

      lastAttemptAt: {
        type:
          Date,

        default:
          Date.now,
      },
    },
    {
      timestamps:
        true,
    }
  );

razorpayWebhookEventSchema.index({
  status:
    1,

  updatedAt:
    1,
});

razorpayWebhookEventSchema.index({
  eventName:
    1,

  createdAt:
    -1,
});

const RazorpayWebhookEvent =
  mongoose.models
    .RazorpayWebhookEvent ||
  mongoose.model(
    "RazorpayWebhookEvent",
    razorpayWebhookEventSchema
  );

export default RazorpayWebhookEvent;