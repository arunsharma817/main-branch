import { Schema, model, models } from "mongoose";

export const RELATIONS = { FATHER: "Father", MOTHER: "Mother", GUARDIAN: "Guardian" };

const parentSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    relation: { type: String, enum: Object.keys(RELATIONS), required: true },
    phone: { type: String, required: true, trim: true },
    email: { type: String, trim: true, lowercase: true, default: "" },
    occupation: { type: String, trim: true, default: "" },
    address: { type: String, trim: true, default: "" },
    // Login account (User with role PARENT). null = parent has no login yet.
    user: { type: Schema.Types.ObjectId, ref: "User", default: null },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

parentSchema.index({ name: 1 });
parentSchema.index({ phone: 1 });

export const Parent = models.Parent || model("Parent", parentSchema);
