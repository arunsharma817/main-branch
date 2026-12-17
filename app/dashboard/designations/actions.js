"use server";

import { isValidObjectId } from "mongoose";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { connectDB } from "@/lib/db";
import { requireSession } from "@/lib/session";
import { CATEGORIES, Designation } from "@/models/Designation";

const schema = z.object({
  name: z.string().trim().min(2, "Enter a designation name.").max(60, "Keep the name under 60 characters."),
  category: z.enum(Object.keys(CATEGORIES), { message: "Choose a category." }),
  description: z.string().trim().max(200, "Keep the description under 200 characters.").optional(),
});

function parse(formData) {
  const parsed = schema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  return { data: { ...parsed.data, isActive: formData.get("isActive") === "on" } };
}

function saveError(e) {
  if (e?.code === 11000) return { error: "A designation with this name already exists." };
  throw e;
}

export async function createDesignation(_prev, formData) {
  await requireSession(["ADMIN"]);
  await connectDB();
  const result = parse(formData);
  if (result.error) return { error: result.error };

  try {
    await Designation.create(result.data);
  } catch (e) {
    return saveError(e);
  }
  revalidatePath("/dashboard/designations");
  redirect("/dashboard/designations");
}

export async function updateDesignation(id, _prev, formData) {
  await requireSession(["ADMIN"]);
  await connectDB();
  if (!isValidObjectId(id)) return { error: "Designation not found." };
  const result = parse(formData);
  if (result.error) return { error: result.error };

  try {
    const updated = await Designation.findByIdAndUpdate(id, result.data);
    if (!updated) return { error: "Designation not found." };
  } catch (e) {
    return saveError(e);
  }
  revalidatePath("/dashboard/designations");
  redirect("/dashboard/designations");
}

export async function deleteDesignation(id) {
  await requireSession(["ADMIN"]);
  await connectDB();
  if (!isValidObjectId(id)) return;
  // TODO: once the Staff module exists, block deletion when staff use this designation
  // (they can be deactivated instead, which hides it from new records but keeps history).
  await Designation.findByIdAndDelete(id);
  revalidatePath("/dashboard/designations");
}
