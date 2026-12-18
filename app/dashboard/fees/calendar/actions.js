"use server";

import { isValidObjectId } from "mongoose";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { isValidISODate, isoToDate } from "@/lib/attendance-rules";
import { connectDB } from "@/lib/db";
import { isValidAcademicYear } from "@/lib/fee-calendar";
import { requireSession } from "@/lib/session";
import { FeeCalendar } from "@/models/FeeCalendar";
import { FeeLedger } from "@/models/FeeLedger";

function parse(formData, { needYear }) {
  const academicYear = String(formData.get("academicYear") ?? "").trim();
  if (needYear && !isValidAcademicYear(academicYear)) return { error: "Enter the academic year like 2026-27." };

  const startMonth = Number(formData.get("startMonth"));
  if (!Number.isInteger(startMonth) || startMonth < 1 || startMonth > 12) return { error: "Choose the first month of monthly fees." };
  const monthlyDueDay = Number(formData.get("monthlyDueDay"));
  if (!Number.isInteger(monthlyDueDay) || monthlyDueDay < 1 || monthlyDueDay > 28) return { error: "Monthly due day must be between 1 and 28." };

  const names = formData.getAll("termName").map((s) => String(s).trim());
  const dues = formData.getAll("termDue").map(String);
  const terms = [];
  for (let i = 0; i < names.length; i++) {
    if (!names[i] && !dues[i]) continue; // blank row
    if (!names[i] || !isValidISODate(dues[i])) return { error: "Each term needs a name and a due date." };
    terms.push({ name: names[i].slice(0, 40), dueDate: isoToDate(dues[i]) });
  }
  if (terms.length > 6) return { error: "Use at most 6 terms." };

  const once = String(formData.get("oneTimeDueDate") ?? "");
  if (once && !isValidISODate(once)) return { error: "Enter a valid one-time due date." };

  return { academicYear, data: { startMonth, monthlyDueDay, terms, oneTimeDueDate: once ? isoToDate(once) : null } };
}

export async function createCalendar(_prev, formData) {
  await requireSession(["ADMIN"]);
  await connectDB();
  const r = parse(formData, { needYear: true });
  if (r.error) return { error: r.error };
  try {
    await FeeCalendar.create({ academicYear: r.academicYear, ...r.data });
  } catch (e) {
    if (e?.code === 11000) return { error: "A fee calendar for this year already exists. Edit it instead." };
    throw e;
  }
  revalidatePath("/dashboard/fees/calendar");
  redirect("/dashboard/fees/calendar");
}

export async function updateCalendar(id, _prev, formData) {
  await requireSession(["ADMIN"]);
  await connectDB();
  if (!isValidObjectId(id)) return { error: "Calendar not found." };
  const r = parse(formData, { needYear: false });
  if (r.error) return { error: r.error };
  if (!(await FeeCalendar.findByIdAndUpdate(id, r.data))) return { error: "Calendar not found." };
  revalidatePath("/dashboard/fees/calendar");
  redirect("/dashboard/fees/calendar");
}

export async function deleteCalendar(id, _prev, _fd) {
  await requireSession(["ADMIN"]);
  await connectDB();
  if (!isValidObjectId(id)) return {};
  const cal = await FeeCalendar.findById(id).lean();
  if (!cal) return {};
  if (await FeeLedger.exists({ academicYear: cal.academicYear })) {
    return { error: "Fees were already generated for this year, so its calendar can't be deleted." };
  }
  await FeeCalendar.findByIdAndDelete(id);
  revalidatePath("/dashboard/fees/calendar");
  return {};
}
