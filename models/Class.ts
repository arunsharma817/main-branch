import { Schema, model, models, type Model, type InferSchemaType } from "mongoose";

const classSchema = new Schema(
  {
    name: { type: String, required: true, trim: true }, // e.g. "5" or "Nursery"
    section: { type: String, required: true, trim: true, uppercase: true }, // e.g. "A"
    academicYear: { type: String, required: true }, // e.g. "2026-27"
    classTeacher: { type: Schema.Types.ObjectId, ref: "User", default: null },
    room: { type: String, trim: true, default: "" },
    capacity: { type: Number, required: true, min: 1, default: 40 },
  },
  { timestamps: true }
);

// One section per class per year
classSchema.index({ name: 1, section: 1, academicYear: 1 }, { unique: true });

export type ClassDoc = InferSchemaType<typeof classSchema>;
export const Class: Model<ClassDoc> =
  (models.Class as Model<ClassDoc>) || model<ClassDoc>("Class", classSchema);
