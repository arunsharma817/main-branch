import { Schema, model, models } from "mongoose";

const feeHeadSchema = new Schema(
  {
    name: { type: String, required: true, trim: true }, // e.g. "Tuition Fee"
    description: { type: String, trim: true, default: "" },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);
feeHeadSchema.index({ name: 1 }, { unique: true, collation: { locale: "en", strength: 2 } });

export const FeeHead = models.FeeHead || model("FeeHead", feeHeadSchema);
