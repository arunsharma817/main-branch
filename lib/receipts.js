import "server-only";
import { formatDate } from "@/lib/attendance-rules";
import { connectDB } from "@/lib/db";
import { PAYMENT_MODES } from "@/lib/fee-calendar";
import { allocatePayment } from "@/lib/fee-ledger";
import "@/models/Parent";
import { Class } from "@/models/Class";
import { FeeLedger } from "@/models/FeeLedger";
import { Student } from "@/models/Student";

const iso = (d) => new Date(d).toISOString().slice(0, 10);
const MAX_GROUPS = 6;

/** Everything the receipt PDF needs, or null if the id isn't a payment. */
export async function loadReceipt(entryId) {
  await connectDB();
  const entry = await FeeLedger.findById(entryId).lean();
  if (!entry || entry.type !== "PAYMENT") return null;

  const entries = await FeeLedger.find({ student: entry.student, academicYear: entry.academicYear }).sort({ createdAt: 1, _id: 1 }).lean();
  const alloc = allocatePayment(entries, entry._id);
  const reversal = entries.find((e) => e.type === "PAYMENT_REVERSAL" && String(e.reverses) === String(entry._id));

  const student = await Student.findById(entry.student).populate("parents", "name").lean();
  const cls = student ? await Class.findById(student.currentClass).lean() : null;

  // One row per fee head: "Tuition Fee, April 2026 to June 2026 (3 instalments)"
  const byHead = new Map();
  for (const l of alloc?.lines ?? []) {
    if (!byHead.has(l.head)) byHead.set(l.head, { label: l.headName, periods: [], amount: 0 });
    const g = byHead.get(l.head);
    g.periods.push(l.periodLabel);
    g.amount += l.amount;
  }
  let groups = [...byHead.values()].map((g) => ({
    label: g.label,
    detail: g.periods.length === 1 ? g.periods[0] : `${g.periods[0]} to ${g.periods.at(-1)} (${g.periods.length} instalments)`,
    amount: g.amount,
  }));
  if (groups.length > MAX_GROUPS) {
    const rest = groups.slice(MAX_GROUPS - 1);
    groups = [...groups.slice(0, MAX_GROUPS - 1), { label: "Other fees", detail: "", amount: rest.reduce((n, g) => n + g.amount, 0) }];
  }
  if (!groups.length && !alloc?.advance) groups = [{ label: "Fee payment", detail: "", amount: -entry.amount }];

  return {
    studentId: String(entry.student),
    receiptNo: entry.receiptNo ?? "-",
    schoolName: process.env.SCHOOL_NAME || "School",
    schoolAddress: process.env.SCHOOL_ADDRESS || "",
    schoolPhone: process.env.SCHOOL_PHONE || "",
    date: formatDate(iso(entry.receivedOn ?? entry.createdAt)),
    paymentMode: PAYMENT_MODES[entry.paymentMode] ?? entry.paymentMode ?? "-",
    reference: entry.reference || "",
    parentName: (student?.parents ?? []).map((p) => p.name).join(" / "),
    student: {
      name: student?.name ?? "-",
      admissionNo: student?.admissionNo ?? "-",
      className: cls ? `${cls.name}-${cls.section}` : "-",
      academicYear: entry.academicYear,
    },
    groups,
    advance: alloc?.advance ?? 0,
    amount: -entry.amount,
    balanceAfter: alloc?.balanceAfter ?? 0,
    cancelled: reversal ? { date: formatDate(iso(reversal.createdAt)), reason: reversal.note || "" } : null,
  };
}
