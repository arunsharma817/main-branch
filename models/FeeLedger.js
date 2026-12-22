import { Schema, model, models } from "mongoose";
import { PAYMENT_MODES } from "../lib/fee-calendar";

export const ENTRY_TYPES = ["CHARGE", "CONCESSION", "CONCESSION_REVERSAL", "PAYMENT", "PAYMENT_REVERSAL"];
export { PAYMENT_MODES };

// Append-only. Entries are never edited or deleted: mistakes are fixed with a reversing entry.
const ledgerSchema = new Schema(
  {
    student: { type: Schema.Types.ObjectId, ref: "Student", required: true },
    academicYear: { type: String, required: true },
    classId: { type: Schema.Types.ObjectId, ref: "Class" },
    type: { type: String, enum: ENTRY_TYPES, required: true },
    // Signed paise: CHARGE and *_REVERSAL are +, CONCESSION and PAYMENT are -
    amount: { type: Number, required: true, validate: Number.isInteger },

    head: { type: Schema.Types.ObjectId, ref: "FeeHead" },
    headName: { type: String },
    periodKey: { type: String }, // "2026-04", "T1" or "ONCE"
    periodLabel: { type: String },
    dueDate: { type: Date },

    refCharge: { type: Schema.Types.ObjectId, ref: "FeeLedger" }, // for CONCESSION entries
    concession: { type: Schema.Types.ObjectId, ref: "Concession" },
    concessionName: { type: String },
    reverses: { type: Schema.Types.ObjectId, ref: "FeeLedger" }, // for *_REVERSAL entries

    paymentMode: { type: String, enum: Object.keys(PAYMENT_MODES) },
    reference: { type: String, default: "" },
    receiptNo: { type: String },
    gatewayPaymentId: { type: String }, // online payments: the gateway's payment id
    gatewayOrderId: { type: String },
    receivedOn: { type: Date },
    note: { type: String, default: "" },
    createdBy: { type: Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true }
);

ledgerSchema.index({ student: 1, academicYear: 1 });
ledgerSchema.index({ academicYear: 1, type: 1 });
// These make generating twice, applying a concession twice, or reversing twice impossible:
ledgerSchema.index({ student: 1, academicYear: 1, head: 1, periodKey: 1 }, { unique: true, partialFilterExpression: { type: "CHARGE" } });
ledgerSchema.index({ refCharge: 1, concession: 1 }, { unique: true, partialFilterExpression: { type: "CONCESSION" } });
// One ledger payment per gateway payment, however many times a notification arrives
ledgerSchema.index({ gatewayPaymentId: 1 }, { unique: true, partialFilterExpression: { gatewayPaymentId: { $type: "string" } } });
ledgerSchema.index({ reverses: 1 }, { unique: true, partialFilterExpression: { reverses: { $exists: true } } });

export const FeeLedger = models.FeeLedger || model("FeeLedger", ledgerSchema);
