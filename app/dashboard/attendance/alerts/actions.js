"use server";

import { revalidatePath } from "next/cache";
import { isValidObjectId } from "mongoose";
import { retryLog } from "@/lib/alerts";
import { requireSession } from "@/lib/session";

export async function retryAlert(id, _prev, _formData) {
  await requireSession(["ADMIN"]);
  if (!isValidObjectId(id)) return { error: "Alert not found." };
  await retryLog(id);
  revalidatePath("/dashboard/attendance/alerts");
  return {};
}
