import { Schema, model, models } from "mongoose";
import { STATUSES } from "../lib/attendance-rules";

const recordSchema = new Schema(
  {
    student: { type: Schema.Types.ObjectId, ref: "Student", required: true },
    status: { type: String, enum: Object.keys(STATUSES), required: true },
    note: { type: String, default: "", maxlength: 100 },
  },
  { _id: false }
);

const historySchema = new Schema(
  {
    by: { type: Schema.Types.ObjectId, ref: "User" },
    at: { type: Date, default: Date.now },
    action: { type: String }, // SUBMITTED | EDITED | ADMIN_BACKFILL | ADMIN_CORRECTION
    reason: { type: String, default: "" },
  },
  { _id: false }
);

// One sheet per class per day
const sheetSchema = new Schema(
  {
    classId: { type: Schema.Types.ObjectId, ref: "Class", required: true },
    date: { type: Date, required: true }, // UTC midnight of the school-local calendar day
    records: [recordSchema],
    submittedBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
    submittedAt: { type: Date, required: true },
    lastEditedBy: { type: Schema.Types.ObjectId, ref: "User" },
    history: [historySchema],
  },
  { timestamps: true }
);

sheetSchema.index({ classId: 1, date: 1 }, { unique: true });
sheetSchema.index({ date: 1 });
sheetSchema.index({ "records.student": 1, date: -1 });

export const AttendanceSheet = models.AttendanceSheet || model("AttendanceSheet", sheetSchema);
