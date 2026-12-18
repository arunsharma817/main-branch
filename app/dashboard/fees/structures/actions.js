"use server";

import { isValidObjectId } from "mongoose";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { connectDB } from "@/lib/db";
import { FREQUENCIES } from "@/lib/fee-calendar";
import { toPaise } from "@/lib/money";
import { requireSession } from "@/lib/session";
import { Class } from "@/models/Class";
import { FeeHead } from "@/models/FeeHead";
import { FeeStructure } from "@/models/FeeStructure";

async function parseLines(formData) {
  const heads = formData.getAll("headId").map(String);
  const amounts = formData.getAll("amount").map(String);
  const freqs = formData.getAll("frequency").map(String);

  const lines = [];
  const seen = new Set();
  for (let i = 0; i < heads.length; i++) {
    if (!heads[i] && !amounts[i]) continue; // blank row
    if (!isValidObjectId(heads[i])) return { error: "Choose a fee head for every row." };
    const amount = toPaise(amounts[i]);
    if (!amount) return { error: "Enter a valid amount for every row, like 2500 or 2500.50." };
    if (!Object.hasOwn(FREQUENCIES, freqs[i])) return { error: "Choose how often each fee is charged." };
    const key = `${heads[i]}|${freqs[i]}`;
    if (seen.has(key)) return { error: "The same fee head appears twice with the same frequency." };
    seen.add(key);
    lines.push({ head: heads[i], amount, frequency: freqs[i] });
  }
  if (!lines.length) return { error: "Add at least one fee line." };

  const found = await FeeHead.find({ _id: { $in: lines.map((l) => l.head) }, isActive: true }).select("_id").lean();
  if (new Set(lines.map((l) => l.head)).size !== found.length) return { error: "One of the fee heads is inactive or no longer exists." };
  return { lines };
}

export async function createStructure(_prev, formData) {
  await requireSession(["ADMIN"]);
  await connectDB();
  const classId = String(formData.get("classId") ?? "");
  if (!isValidObjectId(classId)) return { error: "Choose a class." };
  const cls = await Class.findById(classId).lean();
  if (!cls) return { error: "Choose a class." };
  const r = await parseLines(formData);
  if (r.error) return { error: r.error };
  try {
    await FeeStructure.create({ classId, academicYear: cls.academicYear, lines: r.lines });
  } catch (e) {
    if (e?.code === 11000) return { error: "This class already has a fee structure. Edit it instead." };
    throw e;
  }
  revalidatePath("/dashboard/fees/structures");
  redirect("/dashboard/fees/structures");
}

export async function updateStructure(id, _prev, formData) {
  await requireSession(["ADMIN"]);
  await connectDB();
  if (!isValidObjectId(id)) return { error: "Fee structure not found." };
  const r = await parseLines(formData);
  if (r.error) return { error: r.error };
  if (!(await FeeStructure.findByIdAndUpdate(id, { lines: r.lines }))) return { error: "Fee structure not found." };
  revalidatePath("/dashboard/fees/structures");
  redirect("/dashboard/fees/structures");
}

export async function deleteStructure(id, _prev, _fd) {
  await requireSession(["ADMIN"]);
  await connectDB();
  if (!isValidObjectId(id)) return {};
  await FeeStructure.findByIdAndDelete(id); // fees already generated are not affected
  revalidatePath("/dashboard/fees/structures");
  return {};
}
