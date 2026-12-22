import "server-only";
import { isoToDate, todayISO } from "@/lib/attendance-rules";
import { connectDB } from "@/lib/db";
import { appliesToHead, buildLedger, discountFor, sortConcessions } from "@/lib/fee-ledger";
import { academicYearFor, installmentsFor } from "@/lib/fee-calendar";
import { formatINR } from "@/lib/money";
import { Class } from "@/models/Class";
import { Concession } from "@/models/Concession";
import { Counter } from "@/models/Counter";
import { FeeCalendar } from "@/models/FeeCalendar";
import { FeeHead } from "@/models/FeeHead";
import { FeeLedger } from "@/models/FeeLedger";
import { FeeStructure } from "@/models/FeeStructure";
import { Student } from "@/models/Student";

async function insertIgnoringDuplicates(docs) {
  if (!docs.length) return;
  try {
    await FeeLedger.insertMany(docs, { ordered: false });
  } catch (e) {
    const allDuplicates = e?.code === 11000 || (e?.writeErrors?.length && e.writeErrors.every((w) => (w.err?.code ?? w.code) === 11000));
    if (!allDuplicates) throw e;
  }
}

export async function loadLedger(studentId, academicYear) {
  await connectDB();
  const entries = await FeeLedger.find({ student: studentId, academicYear }).sort({ createdAt: 1, _id: 1 }).lean();
  return buildLedger(entries, todayISO());
}

/** Gives every active concession of the student its share of each charge that doesn't have it yet. */
export async function applyConcessions(studentId, academicYear, userId) {
  const [charges, concessions] = await Promise.all([
    FeeLedger.find({ student: studentId, academicYear, type: "CHARGE" }).lean(),
    Concession.find({ student: studentId, academicYear, isActive: true }).lean(),
  ]);
  if (!charges.length || !concessions.length) return 0;

  const existing = await FeeLedger.find({
    refCharge: { $in: charges.map((c) => c._id) },
    type: { $in: ["CONCESSION", "CONCESSION_REVERSAL"] },
  }).lean();

  const discounted = new Map(); // charge id -> positive paise already discounted
  const have = new Set(); // "charge|concession" pairs already applied
  for (const e of existing) {
    discounted.set(String(e.refCharge), (discounted.get(String(e.refCharge)) ?? 0) - e.amount);
    if (e.type === "CONCESSION") have.add(`${e.refCharge}|${e.concession}`);
  }

  const ordered = sortConcessions(concessions);
  const docs = [];
  for (const charge of charges) {
    let done = discounted.get(String(charge._id)) ?? 0;
    for (const c of ordered) {
      if (have.has(`${charge._id}|${c._id}`) || !appliesToHead(c, charge.head)) continue;
      const amt = discountFor(charge.amount, c, done);
      if (amt <= 0) continue;
      done += amt;
      docs.push({
        student: studentId, academicYear, classId: charge.classId, type: "CONCESSION", amount: -amt,
        head: charge.head, headName: charge.headName, periodKey: charge.periodKey, periodLabel: charge.periodLabel,
        dueDate: charge.dueDate, refCharge: charge._id, concession: c._id, concessionName: c.name, createdBy: userId,
      });
    }
  }
  await insertIgnoringDuplicates(docs);
  return docs.length;
}

/** Undoes every concession entry of one concession by adding reversing entries. */
export async function revokeConcession(concessionId, userId) {
  const concession = await Concession.findById(concessionId);
  if (!concession || !concession.isActive) return { error: "This concession is already revoked." };

  const entries = await FeeLedger.find({ concession: concessionId, type: "CONCESSION" }).lean();
  const reversals = entries.map((e) => ({
    student: e.student, academicYear: e.academicYear, classId: e.classId, type: "CONCESSION_REVERSAL", amount: -e.amount,
    head: e.head, headName: e.headName, periodKey: e.periodKey, periodLabel: e.periodLabel, dueDate: e.dueDate,
    refCharge: e.refCharge, concession: e.concession, concessionName: e.concessionName,
    reverses: e._id, note: "Concession revoked", createdBy: userId,
  }));
  await insertIgnoringDuplicates(reversals);

  concession.isActive = false;
  concession.revokedAt = new Date();
  concession.revokedBy = userId;
  await concession.save();
  return {};
}

const monthStart = (d) => new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1));

/**
 * Creates the charges for every active student in a class from the class's fee structure.
 * Safe to run again: only missing charges are added, existing ones are never changed.
 * Installments due before the month a student was admitted are skipped (one-time fees are not).
 */
export async function generateForClass({ classId, commit, userId }) {
  await connectDB();
  const cls = await Class.findById(classId).lean();
  if (!cls) return { error: "Class not found." };

  const [structure, calendar] = await Promise.all([
    FeeStructure.findOne({ classId }).lean(),
    FeeCalendar.findOne({ academicYear: cls.academicYear }).lean(),
  ]);
  if (!structure || !structure.lines.length) return { error: `Class ${cls.name}-${cls.section} has no fee structure yet.` };
  if (!calendar) return { error: `Add a fee calendar for ${cls.academicYear} first.` };

  const heads = await FeeHead.find({ _id: { $in: structure.lines.map((l) => l.head) } }).lean();
  const headById = new Map(heads.map((h) => [String(h._id), h]));
  for (const line of structure.lines) {
    const h = headById.get(String(line.head));
    if (!h) return { error: "A fee head in this structure no longer exists. Edit the structure." };
    if (!h.isActive) return { error: `The fee head "${h.name}" is inactive. Reactivate it or remove it from the structure.` };
    if (line.frequency === "TERM" && !calendar.terms.length) return { error: "The fee calendar has no terms, but the structure has per-term fees." };
    if (line.frequency === "ONE_TIME" && !calendar.oneTimeDueDate) return { error: "The fee calendar has no one-time due date, but the structure has a one-time fee." };
  }

  const students = await Student.find({ currentClass: classId, isActive: true }).select("admissionDate").lean();
  if (!students.length) return { error: "This class has no active students." };

  const wanted = [];
  for (const s of students) {
    const admitted = monthStart(new Date(s.admissionDate));
    for (const line of structure.lines) {
      const head = headById.get(String(line.head));
      for (const inst of installmentsFor(line.frequency, calendar, cls.academicYear)) {
        if (line.frequency !== "ONE_TIME" && inst.dueDate < admitted) continue;
        wanted.push({
          student: s._id, academicYear: cls.academicYear, classId, type: "CHARGE", amount: line.amount,
          head: head._id, headName: head.name, periodKey: inst.periodKey, periodLabel: inst.periodLabel,
          dueDate: inst.dueDate, createdBy: userId,
        });
      }
    }
  }

  const existing = await FeeLedger.find({ student: { $in: students.map((s) => s._id) }, academicYear: cls.academicYear, type: "CHARGE" })
    .select("student head periodKey").lean();
  const have = new Set(existing.map((e) => `${e.student}|${e.head}|${e.periodKey}`));
  const fresh = wanted.filter((d) => !have.has(`${d.student}|${d.head}|${d.periodKey}`));

  const summary = {
    className: `${cls.name}-${cls.section}`,
    academicYear: cls.academicYear,
    students: students.length,
    toCreate: fresh.length,
    alreadyThere: wanted.length - fresh.length,
    amount: fresh.reduce((n, d) => n + d.amount, 0),
  };
  if (!commit) return { summary };

  await insertIgnoringDuplicates(fresh);
  let concessionEntries = 0;
  for (const sid of new Set(fresh.map((d) => String(d.student)))) {
    concessionEntries += await applyConcessions(sid, cls.academicYear, userId);
  }
  return { summary, created: fresh.length, concessionEntries };
}

export async function addPayment({ studentId, academicYear, amount, mode, reference, receivedOn, note, userId }) {
  await connectDB();
  const { summary } = await loadLedger(studentId, academicYear);
  if (amount > summary.balance) {
    return { error: `That is more than the outstanding balance of ${formatINR(Math.max(0, summary.balance))}.` };
  }
  const counter = await Counter.findOneAndUpdate({ _id: `receipt-${academicYear}` }, { $inc: { seq: 1 } }, { upsert: true, new: true });
  const receiptNo = `${academicYear}/${String(counter.seq).padStart(5, "0")}`;

  const student = await Student.findById(studentId).select("currentClass").lean();
  const entry = await FeeLedger.create({
    student: studentId, academicYear, classId: student?.currentClass, type: "PAYMENT", amount: -amount,
    paymentMode: mode, reference, receiptNo, receivedOn, note, createdBy: userId,
  });
  return { receiptNo, entryId: String(entry._id) };
}

export async function reversePayment({ entryId, reason, userId }) {
  await connectDB();
  const entry = await FeeLedger.findById(entryId).lean();
  if (!entry || entry.type !== "PAYMENT") return { error: "Payment not found." };
  try {
    await FeeLedger.create({
      student: entry.student, academicYear: entry.academicYear, classId: entry.classId, type: "PAYMENT_REVERSAL",
      amount: -entry.amount, reverses: entry._id, receiptNo: entry.receiptNo, note: reason, createdBy: userId,
    });
  } catch (e) {
    if (e?.code === 11000) return { error: "This payment was already reversed." };
    throw e;
  }
  return {};
}

/** This academic year if it has fees, otherwise the latest year that does (null if none). */
export async function defaultFeeYear(today) {
  await connectDB();
  const current = academicYearFor(today);
  if (await FeeLedger.exists({ academicYear: current })) return current;
  return (await FeeLedger.distinct("academicYear")).sort().at(-1) ?? null;
}

/**
 * Puts a confirmed gateway payment into the ledger. Safe to call twice for the same gateway payment:
 * the existing entry is returned. Overpaying is allowed here (the money is already received): it
 * shows as an advance.
 */
export async function recordOnlinePayment({ order, paymentId, method }) {
  await connectDB();
  const existing = await FeeLedger.findOne({ gatewayPaymentId: paymentId, type: "PAYMENT" });
  if (existing) return existing;

  const counter = await Counter.findOneAndUpdate({ _id: `receipt-${order.academicYear}` }, { $inc: { seq: 1 } }, { upsert: true, new: true });
  const receiptNo = `${order.academicYear}/${String(counter.seq).padStart(5, "0")}`;
  const student = await Student.findById(order.student).select("currentClass").lean();

  return FeeLedger.create({
    student: order.student, academicYear: order.academicYear, classId: student?.currentClass, type: "PAYMENT",
    amount: -order.amount, paymentMode: "ONLINE", reference: paymentId, gatewayPaymentId: paymentId,
    gatewayOrderId: order.orderId, receiptNo, receivedOn: isoToDate(todayISO()),
    note: method ? `Online (${method})` : "Online payment", createdBy: order.initiatedBy,
  });
}
