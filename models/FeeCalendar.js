import { Schema, model, models } from "mongoose";

// When fees fall due, for one academic year
const calendarSchema = new Schema(
  {
    academicYear: { type: String, required: true, unique: true }, // "2026-27"
    startMonth: { type: Number, min: 1, max: 12, default: 4 }, // first month of monthly fees (4 = April)
    monthlyDueDay: { type: Number, min: 1, max: 28, default: 10 },
    terms: [{ name: { type: String, required: true, trim: true }, dueDate: { type: Date, required: true }, _id: false }],
    oneTimeDueDate: { type: Date, default: null },
  },
  { timestamps: true }
);

export const FeeCalendar = models.FeeCalendar || model("FeeCalendar", calendarSchema);
