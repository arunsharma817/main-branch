import { Schema, model, models } from "mongoose";

// The fees for one class (a class already belongs to one academic year)
const structureSchema = new Schema(
  {
    classId: { type: Schema.Types.ObjectId, ref: "Class", required: true, unique: true },
    academicYear: { type: String, required: true },
    lines: [
      {
        head: { type: Schema.Types.ObjectId, ref: "FeeHead", required: true },
        amount: { type: Number, required: true, min: 1, validate: Number.isInteger }, // paise, per installment
        frequency: { type: String, enum: ["MONTHLY", "TERM", "ONE_TIME"], required: true },
        _id: false,
      },
    ],
  },
  { timestamps: true }
);

export const FeeStructure = models.FeeStructure || model("FeeStructure", structureSchema);
