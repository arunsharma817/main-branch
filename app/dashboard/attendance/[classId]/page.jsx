import Link from "next/link";
import { isValidObjectId } from "mongoose";
import { notFound, redirect } from "next/navigation";
import { alertChannels } from "@/lib/alerts";
import { STATUSES, formatDate, formatTime, getEditState, isValidISODate, isoToDate, todayISO } from "@/lib/attendance-rules";
import { connectDB } from "@/lib/db";
import { requireSession } from "@/lib/session";
import { AttendanceSheet } from "@/models/AttendanceSheet";
import { Class } from "@/models/Class";
import { Student } from "@/models/Student";
import AttendanceForm from "./attendance-form";
import styles from "../attendance.module.css";

export const metadata = { title: "Take attendance" };

export default async function MarkAttendancePage({ params, searchParams }) {
  const session = await requireSession(["TEACHER", "ADMIN"]);
  const { classId } = await params;
  const { date: dateParam } = await searchParams;
  if (!isValidObjectId(classId)) notFound();

  await connectDB();
  const cls = await Class.findById(classId).lean();
  if (!cls) notFound();
  if (session.role === "TEACHER" && String(cls.classTeacher) !== session.userId) redirect("/dashboard/attendance");

  const today = todayISO();
  const dateISO = isValidISODate(dateParam) && dateParam <= today ? dateParam : today;

  const [studentDocs, sheet] = await Promise.all([
    Student.find({ currentClass: classId, isActive: true })
      .collation({ locale: "en", numericOrdering: true })
      .sort({ rollNo: 1, name: 1 })
      .lean(),
    AttendanceSheet.findOne({ classId, date: isoToDate(dateISO) }).lean(),
  ]);

  const state = getEditState({ role: session.role, dateISO, sheet });
  const channels = alertChannels();

  const students = studentDocs.map((s) => ({ id: String(s._id), name: s.name, rollNo: s.rollNo, admissionNo: s.admissionNo }));
  const initial = Object.fromEntries((sheet?.records ?? []).map((r) => [String(r.student), { status: r.status, note: r.note }]));

  return (
    <main className={styles.wrap}>
      <Link href={`/dashboard/attendance?date=${dateISO}`} className={styles.link}>All classes</Link>
      <h1>Class {cls.name}-{cls.section}</h1>

      <form method="get" className={styles.dateBar}>
        <label htmlFor="date">Date</label>
        <input id="date" name="date" type="date" max={today} defaultValue={dateISO} />
        <button type="submit" className={styles.secondary}>Go</button>
        <span className={styles.dateLabel}>{formatDate(dateISO)}{dateISO === today ? " (today)" : ""}</span>
      </form>

      {students.length === 0 ? (
        <p className={styles.empty}>This class has no active students yet.</p>
      ) : (
        <AttendanceForm
          key={`${dateISO}-${sheet ? sheet.updatedAt?.toISOString?.() ?? "x" : "new"}`}
          classId={classId}
          dateISO={dateISO}
          students={students}
          initial={initial}
          statuses={STATUSES}
          canEdit={Boolean(state.canEdit)}
          needsReason={Boolean(state.needsReason)}
          adminOverride={Boolean(state.adminOverride)}
          message={state.message ?? ""}
          hasSheet={Boolean(sheet)}
          submittedLabel={sheet ? formatTime(sheet.submittedAt) : ""}
          closesLabel={sheet && state.closesAt && state.canEdit && !state.adminOverride ? formatTime(state.closesAt) : ""}
          alertsOn={dateISO === today && (channels.whatsapp || channels.push)}
        />
      )}
    </main>
  );
}
