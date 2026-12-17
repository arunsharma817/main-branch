import { Schema, model, models } from "mongoose";

// One row per (student, parent, day, channel). The unique index is what stops duplicate alerts.
const alertLogSchema = new Schema(
  {
    student: { type: Schema.Types.ObjectId, ref: "Student", required: true },
    parent: { type: Schema.Types.ObjectId, ref: "Parent", default: null },
    date: { type: Date, required: true },
    type: { type: String, default: "ABSENT" },
    channel: { type: String, enum: ["WHATSAPP", "PUSH", "NONE"], required: true },
    status: { type: String, enum: ["PENDING", "SENT", "FAILED", "SKIPPED"], required: true },
    error: { type: String, default: "" },
    providerId: { type: String, default: "" }, // WhatsApp message id
    attempts: { type: Number, default: 0 },
    sentAt: { type: Date },
    payload: { type: Schema.Types.Mixed },
  },
  { timestamps: true }
);

alertLogSchema.index({ student: 1, parent: 1, date: 1, channel: 1, type: 1 }, { unique: true });
alertLogSchema.index({ createdAt: -1 });

export const AlertLog = models.AlertLog || model("AlertLog", alertLogSchema);
