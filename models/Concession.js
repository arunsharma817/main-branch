import { Schema, model, models } from "mongoose";

const concessionSchema = new Schema(
  {
    student: { type: Schema.Types.ObjectId, ref: "Student", required: true },
    academicYear: { type: String, required: true },
    name: { type: String, required: true, trim: true }, // "Sibling discount", "Scholarship"...
    type: { type: String, enum: ["PERCENT", "FLAT"], required: true },
    value: { type: Number, required: true, min: 1, validate: Number.isInteger }, // PERCENT: basis points (1000 = 10%). FLAT: paise per installment
    heads: [{ type: Schema.Types.ObjectId, ref: "FeeHead" }], // empty = all heads
    note: { type: String, trim: true, default: "" },
    isActive: { type: Boolean, default: true },
    createdBy: { type: Schema.Types.ObjectId, ref: "User" },
    revokedAt: { type: Date },
    revokedBy: { type: Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true }
);
concessionSchema.index({ student: 1, academicYear: 1 });

export const Concession = models.Concession || model("Concession", concessionSchema);
