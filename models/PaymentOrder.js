import { Schema, model, models } from "mongoose";

// One online payment attempt: created by the server for a fixed amount before the parent is sent to the gateway
const orderSchema = new Schema(
  {
    gateway: { type: String, default: "RAZORPAY" },
    orderId: { type: String }, // the gateway's order id
    student: { type: Schema.Types.ObjectId, ref: "Student", required: true },
    academicYear: { type: String, required: true },
    amount: { type: Number, required: true, validate: Number.isInteger }, // paise
    currency: { type: String, default: "INR" },
    status: { type: String, enum: ["CREATED", "PROCESSING", "PAID"], default: "CREATED" },
    initiatedBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
    paymentId: { type: String },
    method: { type: String }, // upi, card, netbanking...
    ledgerEntry: { type: Schema.Types.ObjectId, ref: "FeeLedger" },
    processingAt: { type: Date },
    paidAt: { type: Date },
    failedAttempts: { type: Number, default: 0 },
    lastFailure: { type: String, default: "" },
  },
  { timestamps: true }
);
orderSchema.index({ orderId: 1 }, { unique: true, partialFilterExpression: { orderId: { $type: "string" } } });
orderSchema.index({ createdAt: -1 });
orderSchema.index({ student: 1, status: 1 });

export const PaymentOrder = models.PaymentOrder || model("PaymentOrder", orderSchema);
