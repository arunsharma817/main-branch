"use server";

import { isValidObjectId } from "mongoose";
import { revalidatePath } from "next/cache";
import { generateForClass } from "@/lib/fee-engine";
import { requireSession } from "@/lib/session";

/** commit=false only previews what would be created. */
export async function generateFees(classId, commit) {
  const session = await requireSession(["ADMIN"]);
  if (!isValidObjectId(classId)) return { error: "Choose a class." };
  const result = await generateForClass({ classId, commit: Boolean(commit), userId: session.userId });
  if (commit && !result.error) revalidatePath("/dashboard/fees");
  return result;
}
