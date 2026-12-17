import { Schema, model, models } from "mongoose";

export const GENDERS = { MALE: "Male", FEMALE: "Female", OTHER: "Other" };
export const BLOOD_GROUPS = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"];

const studentSchema = new Schema(
  {
    admissionNo: { type: String, required: true, trim: true, uppercase: true },
    name: { type: String, required: true, trim: true },
    gender: { type: String, enum: Object.keys(GENDERS), required: true },
    dateOfBirth: { type: Date, required: true },
    admissionDate: { type: Date, required: true, default: Date.now },
    currentClass: { type: Schema.Types.ObjectId, ref: "Class", required: true },
    rollNo: { type: String, trim: true, default: "" },
    bloodGroup: { type: String, enum: [...BLOOD_GROUPS, ""], default: "" },
    email: { type: String, trim: true, lowercase: true, default: "" },
    address: { type: String, trim: true, default: "" },
    parents: [{ type: Schema.Types.ObjectId, ref: "Parent" }],
    // Login account (User with role STUDENT). null = no login yet.
    user: { type: Schema.Types.ObjectId, ref: "User", default: null },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

studentSchema.index({ admissionNo: 1 }, { unique: true });
studentSchema.index({ currentClass: 1 });
studentSchema.index({ parents: 1 });
studentSchema.index({ name: 1 });

export const Student = models.Student || model("Student", studentSchema);
