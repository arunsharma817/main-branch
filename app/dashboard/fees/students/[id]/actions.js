"use server";

import { isValidObjectId } from "mongoose";
import { revalidatePath } from "next/cache";
import { isValidISODate, isoToDate, todayISO } from "@/lib/attendance-rules";
import { addPayment, reversePayment } from "@/lib/fee-engine";
import { PAYMENT_MODES, isValidAcademicYear } from "@/lib/fee-calendar";
import { toPaise } from "@/lib/money";
import { connectDB } from "@/lib/db";
import { requireSession } from "@/lib/session";
import { Student } from "@/models/Student";

export async function recordPayment(studentId, academicYear, _prev, formData) {
  const session = await requireSession(["ADMIN"]);
  if (!isValidObjectId(studentId) || !isValidAcademicYear(academicYear)) return { error: "Invalid request." };

  const amount = toPaise(formData.get("amount"));
  if (!amount) return { error: "Enter a valid amount, like 2500 or 2500.50." };
  const mode = String(formData.get("mode") ?? "");
  if (mode === "ONLINE" || !Object.hasOwn(PAYMENT_MODES, mode)) return { error: "Choose how the payment was made." };
  const receivedOn = String(formData.get("receivedOn") ?? "");
  if (!isValidISODate(receivedOn) || receivedOn > todayISO()) return { error: "Enter the date the money was received (not in the future)." };

  await connectDB();
  if (!(await Student.exists({ _id: studentId }))) return { error: "Student not found." };

  const r = await addPayment({
    studentId, academicYear, amount, mode,
    reference: String(formData.get("reference") ?? "").trim().slice(0, 50),
    note: String(formData.get("note") ?? "").trim().slice(0, 100),
    receivedOn: isoToDate(receivedOn), userId: session.userId,
  });
  if (r.error) return r;
  revalidatePath(`/dashboard/fees/students/${studentId}`);
  return { ok: true, receiptNo: r.receiptNo, entryId: r.entryId };
}

export async function reversePaymentAction(entryId, studentId, _prev, formData) {
  const session = await requireSession(["ADMIN"]);
  if (!isValidObjectId(entryId)) return { error: "Payment not found." };
  const reason = String(formData.get("reason") ?? "").trim().slice(0, 100);
  if (reason.length < 5) return { error: "Enter a reason (at least 5 characters)." };
  const r = await reversePayment({ entryId, reason, userId: session.userId });
  if (r.error) return r;
  revalidatePath(`/dashboard/fees/students/${studentId}`);
  return {};
}
