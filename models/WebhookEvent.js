import { Schema, model, models } from "mongoose";

// Every gateway notification we receive. The unique event id is what stops one being processed twice.
const eventSchema = new Schema(
  {
    provider: { type: String, default: "RAZORPAY" },
    eventId: { type: String, required: true },
    event: { type: String },
    status: { type: String, enum: ["RECEIVED", "PROCESSED", "IGNORED", "FLAGGED", "FAILED"], default: "RECEIVED" },
    detail: { type: String, default: "" },
    orderId: { type: String },
    paymentId: { type: String },
  },
  { timestamps: true }
);
eventSchema.index({ provider: 1, eventId: 1 }, { unique: true });
eventSchema.index({ createdAt: -1 });

export const WebhookEvent = models.WebhookEvent || model("WebhookEvent", eventSchema);
