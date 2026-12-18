"use server";

import { isValidObjectId } from "mongoose";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { connectDB } from "@/lib/db";
import { requireSession } from "@/lib/session";
import { FeeHead } from "@/models/FeeHead";
import { FeeLedger } from "@/models/FeeLedger";
import { FeeStructure } from "@/models/FeeStructure";

const schema = z.object({
  name: z.string().trim().min(2, "Enter a fee head name.").max(60, "Keep the name under 60 characters."),
  description: z.string().trim().max(200).optional(),
});

function parse(formData) {
  const parsed = schema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  return { data: { ...parsed.data, description: parsed.data.description ?? "", isActive: formData.get("isActive") === "on" } };
}

const dup = (e) => {
  if (e?.code === 11000) return { error: "A fee head with this name already exists." };
  throw e;
};

export async function createHead(_prev, formData) {
  await requireSession(["ADMIN"]);
  await connectDB();
  const r = parse(formData);
  if (r.error) return { error: r.error };
  try { await FeeHead.create(r.data); } catch (e) { return dup(e); }
  revalidatePath("/dashboard/fees/heads");
  redirect("/dashboard/fees/heads");
}

export async function updateHead(id, _prev, formData) {
  await requireSession(["ADMIN"]);
  await connectDB();
  if (!isValidObjectId(id)) return { error: "Fee head not found." };
  const r = parse(formData);
  if (r.error) return { error: r.error };
  try {
    if (!(await FeeHead.findByIdAndUpdate(id, r.data))) return { error: "Fee head not found." };
  } catch (e) { return dup(e); }
  revalidatePath("/dashboard/fees/heads");
  redirect("/dashboard/fees/heads");
}

export async function deleteHead(id, _prev, _fd) {
  await requireSession(["ADMIN"]);
  await connectDB();
  if (!isValidObjectId(id)) return {};
  if ((await FeeStructure.exists({ "lines.head": id })) || (await FeeLedger.exists({ head: id }))) {
    return { error: "This head is used in a fee structure or the ledger. Mark it inactive instead." };
  }
  await FeeHead.findByIdAndDelete(id);
  revalidatePath("/dashboard/fees/heads");
  return {};
}
