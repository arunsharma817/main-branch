import "server-only";
import { EDIT_WINDOW_MINUTES, getEditState, isWeeklyOff, isoToDate, todayISO } from "@/lib/attendance-rules";
import { connectDB } from "@/lib/db";
import { academicYearFor } from "@/lib/fee-calendar";
import { loadLedger } from "@/lib/fee-engine";
import { AlertLog } from "@/models/AlertLog";
import { AttendanceSheet } from "@/models/AttendanceSheet";
import { Class } from "@/models/Class";
import { FeeLedger } from "@/models/FeeLedger";
import { Parent } from "@/models/Parent";
import { Student } from "@/models/Student";

const countStatuses = (records) => {
  const c = { PRESENT: 0, ABSENT: 0, LATE: 0, LEAVE: 0 };
  for (const r of records) c[r.status]++;
  return c;
};

/** Money received on payments dated between two UTC-midnight dates (inclusive), excluding reversed ones. */
async function collected(from, to) {
  const pays = await FeeLedger.find({ type: "PAYMENT", receivedOn: { $gte: from, $lte: to } }).select("amount").lean();
  if (!pays.length) return { amount: 0, count: 0 };
  const reversed = new Set(
    (await FeeLedger.find({ type: "PAYMENT_REVERSAL", reverses: { $in: pays.map((p) => p._id) } }).select("reverses").lean()).map((r) => String(r.reverses))
  );
  const live = pays.filter((p) => !reversed.has(String(p._id)));
  return { amount: live.reduce((n, p) => n - p.amount, 0), count: live.length };
}

/** This academic year if it has fees, otherwise the latest year that does. */
async function feeYear(today) {
  const current = academicYearFor(today);
  if (await FeeLedger.exists({ academicYear: current })) return current;
  return (await FeeLedger.distinct("academicYear")).sort().at(-1) ?? null;
}

/**
 * School-wide pending and overdue fees for a year, from sums per student.
 * Because payments go to the oldest instalment first, overdue = max(0, net due before today - paid).
 * (Checked against the full ledger calculation on thousands of random ledgers.)
 */
async function feePosition(year, todayDate) {
  const NET = ["CHARGE", "CONCESSION", "CONCESSION_REVERSAL"];
  const rows = await FeeLedger.aggregate([
    { $match: { academicYear: year } },
    {
      $group: {
        _id: "$student",
        net: { $sum: { $cond: [{ $in: ["$type", NET] }, "$amount", 0] } },
        paid: { $sum: { $cond: [{ $in: ["$type", ["PAYMENT", "PAYMENT_REVERSAL"]] }, { $multiply: ["$amount", -1] }, 0] } },
        pastNet: { $sum: { $cond: [{ $and: [{ $in: ["$type", NET] }, { $lt: ["$dueDate", todayDate] }] }, "$amount", 0] } },
      },
    },
  ]);
  let pending = 0, overdue = 0, overdueStudents = 0;
  for (const r of rows) {
    pending += Math.max(0, r.net - r.paid);
    const o = Math.max(0, r.pastNet - r.paid);
    overdue += o;
    if (o > 0) overdueStudents++;
  }
  return { pending, overdue, overdueStudents };
}

export async function adminStats() {
  await connectDB();
  const today = todayISO();
  const todayDate = isoToDate(today);
  const off = isWeeklyOff(today);
  const monthStart = isoToDate(`${today.slice(0, 8)}01`);

  const [totalStudents, totalClasses, totalParents, perClass, sheets, failedAlerts, todayPaid, monthPaid, year] = await Promise.all([
    Student.countDocuments({ isActive: true }),
    Class.countDocuments(),
    Parent.countDocuments({ isActive: true }),
    Student.aggregate([{ $match: { isActive: true } }, { $group: { _id: "$currentClass", n: { $sum: 1 } } }]),
    AttendanceSheet.find({ date: todayDate }).select("classId records.status").lean(),
    AlertLog.countDocuments({ status: "FAILED", createdAt: { $gte: new Date(Date.now() - 24 * 3600 * 1000) } }),
    collected(todayDate, todayDate),
    collected(monthStart, todayDate),
    feeYear(today),
  ]);

  const studentsByClass = new Map(perClass.map((r) => [String(r._id), r.n]));
  const done = new Set(sheets.map((s) => String(s.classId)));
  const counts = countStatuses(sheets.flatMap((s) => s.records));
  const marked = counts.PRESENT + counts.ABSENT + counts.LATE + counts.LEAVE;
  const waiting = [...studentsByClass].filter(([id]) => !done.has(id));

  const fees = year ? { year, ...(await feePosition(year, todayDate)) } : null;

  return {
    today, off,
    totalStudents, totalClasses, totalParents,
    attendance: {
      present: counts.PRESENT + counts.LATE, late: counts.LATE, absent: counts.ABSENT, leave: counts.LEAVE, marked,
      classesDone: done.size,
      classesNeeded: studentsByClass.size,
      pendingClasses: off ? 0 : waiting.length,
      notMarked: off ? 0 : waiting.reduce((n, [, c]) => n + c, 0),
    },
    fees: { today: todayPaid, month: monthPaid, position: fees },
    failedAlerts,
  };
}

export async function teacherStats(userId) {
  await connectDB();
  const today = todayISO();
  const todayDate = isoToDate(today);

  const classes = await Class.find({ classTeacher: userId })
    .collation({ locale: "en", numericOrdering: true })
    .sort({ academicYear: -1, name: 1, section: 1 })
    .lean();
  const ids = classes.map((c) => c._id);

  const [perClass, sheets] = await Promise.all([
    Student.aggregate([{ $match: { isActive: true, currentClass: { $in: ids } } }, { $group: { _id: "$currentClass", n: { $sum: 1 } } }]),
    AttendanceSheet.find({ classId: { $in: ids }, date: todayDate }).lean(),
  ]);
  const studentCount = new Map(perClass.map((r) => [String(r._id), r.n]));
  const sheetOf = new Map(sheets.map((s) => [String(s.classId), s]));

  const absentIds = sheets.flatMap((s) => s.records.filter((r) => r.status === "ABSENT").map((r) => r.student));
  const absentNames = new Map(
    (await Student.find({ _id: { $in: absentIds } }).select("name").lean()).map((s) => [String(s._id), s.name])
  );

  let absentTotal = 0, pending = 0, totalStudents = 0;
  const rows = classes.map((c) => {
    const id = String(c._id);
    const sheet = sheetOf.get(id);
    const state = getEditState({ role: "TEACHER", dateISO: today, sheet });
    const counts = sheet ? countStatuses(sheet.records) : null;
    const n = studentCount.get(id) ?? 0;
    totalStudents += n;
    if (counts) absentTotal += counts.ABSENT;
    const weeklyOff = isWeeklyOff(today);
    if (!sheet && !weeklyOff && n > 0) pending++;
    return {
      id, label: `${c.name}-${c.section}`, students: n, counts, hasSheet: Boolean(sheet), weeklyOff,
      closesAt: sheet && state.canEdit ? state.closesAt : null,
      locked: Boolean(sheet) && !state.canEdit,
      absent: sheet ? sheet.records.filter((r) => r.status === "ABSENT").map((r) => ({ id: String(r.student), name: absentNames.get(String(r.student)) ?? "Student", note: r.note })) : [],
    };
  });

  return { today, off: isWeeklyOff(today), classes: rows, totalStudents, absentTotal, pending, windowMinutes: EDIT_WINDOW_MINUTES };
}

async function statusFor(children) {
  const today = isoToDate(todayISO());
  const classIds = [...new Set(children.map((c) => String(c.currentClass?._id ?? c.currentClass)))];
  const sheets = await AttendanceSheet.find({ classId: { $in: classIds }, date: today }).select("classId records").lean();
  const sheetOf = new Map(sheets.map((s) => [String(s.classId), s]));
  return (child) => {
    const sheet = sheetOf.get(String(child.currentClass?._id ?? child.currentClass));
    if (!sheet) return null;
    return sheet.records.find((r) => String(r.student) === String(child._id))?.status ?? null;
  };
}

export async function parentStats(userId) {
  await connectDB();
  const parent = await Parent.findOne({ user: userId }).lean();
  const children = parent
    ? await Student.find({ parents: parent._id, isActive: true }).sort({ name: 1 }).populate("currentClass", "name section academicYear").lean()
    : [];
  const statusOf = await statusFor(children);

  const rows = [];
  for (const c of children) {
    let fees = null;
    if (c.currentClass) {
      const { installments, summary } = await loadLedger(c._id, c.currentClass.academicYear);
      if (installments.length) fees = summary;
    }
    rows.push({
      id: String(c._id), name: c.name, className: c.currentClass ? `${c.currentClass.name}-${c.currentClass.section}` : "-",
      today: statusOf(c), fees,
    });
  }
  return { today: todayISO(), off: isWeeklyOff(todayISO()), children: rows };
}

export async function studentStats(userId) {
  await connectDB();
  const student = await Student.findOne({ user: userId }).populate("currentClass", "name section academicYear").lean();
  if (!student) return null;
  const statusOf = await statusFor([student]);
  return {
    today: todayISO(), off: isWeeklyOff(todayISO()),
    name: student.name, admissionNo: student.admissionNo,
    className: student.currentClass ? `${student.currentClass.name}-${student.currentClass.section}` : "-",
    academicYear: student.currentClass?.academicYear ?? "-",
    status: statusOf(student),
  };
}
