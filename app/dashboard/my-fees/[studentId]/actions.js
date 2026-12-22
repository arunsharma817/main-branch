"use server";

import { isValidObjectId } from "mongoose";
import { revalidatePath } from "next/cache";
import { connectDB } from "@/lib/db";
import { loadLedger } from "@/lib/fee-engine";
import { formatINR } from "@/lib/money";
import { settleOrder } from "@/lib/online-payments";
import { parentOwnsStudent } from "@/lib/parent-access";
import { createGatewayOrder, gatewayConfigured, verifyCheckoutSignature } from "@/lib/payment-gateway";
import { requireSession } from "@/lib/session";
import { Parent } from "@/models/Parent";
import { PaymentOrder } from "@/models/PaymentOrder";
import { Student } from "@/models/Student";

/** Step 1: the server fixes the amount and creates the gateway order. The browser can't change it. */
export async function createPaymentOrder(studentId, amountPaise) {
  const session = await requireSession(["PARENT"]);
  if (!gatewayConfigured()) return { error: "Online payment isn't available yet. Please pay at the school office." };
  if (!isValidObjectId(studentId) || !Number.isInteger(amountPaise)) return { error: "Invalid request." };

  await connectDB();
  if (!(await parentOwnsStudent(session.userId, studentId))) return { error: "Student not found." };
  const student = await Student.findById(studentId).populate("currentClass", "academicYear").lean();
  const year = student?.currentClass?.academicYear;
  if (!year) return { error: "There are no fees for this student yet." };

  const { summary } = await loadLedger(studentId, year);
  if (amountPaise < 100) return { error: "The smallest online payment is Rs. 1." };
  if (amountPaise > summary.balance) return { error: `That is more than the balance of ${formatINR(Math.max(0, summary.balance))}.` };

  const pending = await PaymentOrder.create({ student: studentId, academicYear: year, amount: amountPaise, initiatedBy: session.userId });
  try {
    const order = await createGatewayOrder({ amount: amountPaise, receipt: String(pending._id), notes: { studentId, academicYear: year } });
    pending.orderId = order.id;
    await pending.save();
  } catch (e) {
    console.error("Could not create gateway order", e);
    await PaymentOrder.deleteOne({ _id: pending._id });
    return { error: "We couldn't start the payment. Please try again in a moment." };
  }

  const parent = await Parent.findOne({ user: session.userId }).select("name email phone").lean();
  return {
    keyId: process.env.RAZORPAY_KEY_ID,
    orderId: pending.orderId,
    amount: amountPaise,
    schoolName: process.env.SCHOOL_NAME || "School",
    description: `Fees for ${student.name}`,
    prefill: { name: parent?.name ?? "", email: parent?.email ?? "", contact: parent?.phone ?? "" },
  };
}

/** Step 3: the browser reports success. We verify the signature, then ask the gateway. The webhook does the same independently. */
export async function confirmOnlinePayment({ orderId, paymentId, signature }) {
  const session = await requireSession(["PARENT"]);
  if (![orderId, paymentId, signature].every((v) => typeof v === "string" && v.length > 0 && v.length < 100)) return { error: "Invalid request." };

  await connectDB();
  const order = await PaymentOrder.findOne({ orderId }).lean();
  if (!order || !(await parentOwnsStudent(session.userId, order.student))) return { error: "Payment not found." };
  if (!verifyCheckoutSignature(orderId, paymentId, signature)) return { error: "We couldn't verify this payment." };

  const r = await settleOrder({ orderId, paymentId });
  revalidatePath(`/dashboard/my-fees/${order.student}`);
  if (r.status === "paid" || r.status === "already_paid") return { ok: true, entryId: String(r.order.ledgerEntry ?? r.entry?._id ?? "") };
  if (r.status === "in_progress") return { pending: true };
  return { pending: true }; // money may have been taken: the webhook will complete it, and the office can see it
}
