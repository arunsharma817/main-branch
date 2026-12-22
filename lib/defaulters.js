import "server-only";
import { isValidObjectId } from "mongoose";
import { isoToDate, todayISO } from "@/lib/attendance-rules";
import { connectDB } from "@/lib/db";
import { isValidAcademicYear } from "@/lib/fee-calendar";
import { defaultFeeYear } from "@/lib/fee-engine";
import { buildLedger, overdueBreakdown } from "@/lib/fee-ledger";
import { toPaise } from "@/lib/money";
import "@/models/Class";
import "@/models/Parent";
import { FeeLedger } from "@/models/FeeLedger";
import { Student } from "@/models/Student";

/** Turns URL query values into safe filters. */
export async function parseFilters(sp = {}) {
  const year = isValidAcademicYear(sp.year) ? sp.year : await defaultFeeYear(todayISO());
  return {
    year,
    classId: isValidObjectId(sp.classId) ? String(sp.classId) : "",
    minDays: [30, 60, 90].includes(Number(sp.minDays)) ? Number(sp.minDays) : 0,
    minAmount: sp.minAmount ? toPaise(sp.minAmount) ?? 0 : 0, // paise
    q: String(sp.q ?? "").trim().slice(0, 60),
  };
}

const NET = ["CHARGE", "CONCESSION", "CONCESSION_REVERSAL"];

/**
 * Students with fees past their due date, as of today.
 * Step 1 (cheap, in the database): find students whose net due before today is more than they have paid.
 * Step 2 (exact): for just those students, run the full ledger to get overdue instalments, ageing and last payment.
 */
export async function getDefaulters({ year, classId, minDays, minAmount, q }) {
  await connectDB();
  const today = todayISO();
  const none = { today, year, rows: [], totals: { students: 0, overdue: 0, buckets: { d1_30: 0, d31_60: 0, d61_90: 0, d90plus: 0 } } };
  if (!year) return none;

  const match = { academicYear: year };
  if (classId) match.student = { $in: await Student.find({ currentClass: classId }).distinct("_id") };

  const grouped = await FeeLedger.aggregate([
    { $match: match },
    {
      $group: {
        _id: "$student",
        pastNet: { $sum: { $cond: [{ $and: [{ $in: ["$type", NET] }, { $lt: ["$dueDate", isoToDate(today)] }] }, "$amount", 0] } },
        paid: { $sum: { $cond: [{ $in: ["$type", ["PAYMENT", "PAYMENT_REVERSAL"]] }, { $multiply: ["$amount", -1] }, 0] } },
      },
    },
  ]);
  const candidates = grouped.filter((r) => r.pastNet - r.paid > 0).map((r) => r._id);
  if (!candidates.length) return none;

  const [entries, students] = await Promise.all([
    FeeLedger.find({ student: { $in: candidates }, academicYear: year }).sort({ createdAt: 1, _id: 1 }).lean(),
    Student.find({ _id: { $in: candidates } }).populate("currentClass", "name section").populate("parents", "name phone relation isActive").lean(),
  ]);
  const entriesOf = new Map();
  for (const e of entries) {
    const k = String(e.student);
    if (!entriesOf.has(k)) entriesOf.set(k, []);
    entriesOf.get(k).push(e);
  }

  const needle = q.toLowerCase();
  const rows = [];
  for (const s of students) {
    if (needle && !s.name.toLowerCase().includes(needle) && !s.admissionNo.toLowerCase().includes(needle)) continue;

    const list = entriesOf.get(String(s._id)) ?? [];
    const b = overdueBreakdown(buildLedger(list, today).installments, today);
    if (b.overdue <= 0) continue;
    if (b.maxDays < minDays || b.overdue < minAmount) continue;

    const reversed = new Set(list.filter((e) => e.reverses).map((e) => String(e.reverses)));
    const lastPayment = list
      .filter((e) => e.type === "PAYMENT" && !reversed.has(String(e._id)))
      .reduce((latest, e) => (!latest || e.receivedOn > latest ? e.receivedOn : latest), null);

    rows.push({
      studentId: String(s._id),
      admissionNo: s.admissionNo,
      name: s.name,
      className: s.currentClass ? `${s.currentClass.name}-${s.currentClass.section}` : "-",
      parents: (s.parents ?? []).filter((p) => p.isActive).map((p) => ({ name: p.name, phone: p.phone, relation: p.relation })),
      overdue: b.overdue,
      installments: b.count,
      oldestDue: b.oldestDue,
      maxDays: b.maxDays,
      buckets: b.buckets,
      lastPayment,
    });
  }
  rows.sort((a, b) => b.overdue - a.overdue || b.maxDays - a.maxDays);

  const totals = { students: rows.length, overdue: 0, buckets: { d1_30: 0, d31_60: 0, d61_90: 0, d90plus: 0 } };
  for (const r of rows) {
    totals.overdue += r.overdue;
    for (const k of Object.keys(totals.buckets)) totals.buckets[k] += r.buckets[k];
  }
  return { today, year, rows, totals };
}
