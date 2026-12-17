import { Schema, model, models } from "mongoose";

const pushSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: "User", required: true },
    endpoint: { type: String, required: true, unique: true },
    keys: { p256dh: { type: String, required: true }, auth: { type: String, required: true } },
    userAgent: { type: String, default: "" },
  },
  { timestamps: true }
);
pushSchema.index({ user: 1 });

export const PushSubscription = models.PushSubscription || model("PushSubscription", pushSchema);
