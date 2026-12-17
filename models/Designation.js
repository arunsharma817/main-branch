import { Schema, model, models } from "mongoose";

export const CATEGORIES = {
  TEACHING: "Teaching",
  ADMINISTRATIVE: "Administrative",
  SUPPORT: "Support",
};

const designationSchema = new Schema(
  {
    name: { type: String, required: true, trim: true }, // e.g. "Vice Principal"
    category: { type: String, enum: Object.keys(CATEGORIES), required: true },
    description: { type: String, trim: true, default: "" },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

// Names are unique ignoring upper/lower case ("Clerk" and "clerk" count as the same)
designationSchema.index({ name: 1 }, { unique: true, collation: { locale: "en", strength: 2 } });

export const Designation = models.Designation || model("Designation", designationSchema);
