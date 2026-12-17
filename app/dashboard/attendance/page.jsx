import Link from "next/link";
import { EDIT_WINDOW_MINUTES, formatDate, formatTime, getEditState, isValidISODate, isoToDate, todayISO } from "@/lib/attendance-rules";
import { connectDB } from "@/lib/db";
import { requireSession } from "@/lib/session";
import { AttendanceSheet } from "@/models/AttendanceSheet";
import { Class } from "@/models/Class";
import { Student } from "@/models/Student";
import styles from "./attendance.module.css";

export const metadata = { title: "Attendance" };

export default async function AttendancePage({ searchParams }) {
  const session = await requireSession(["TEACHER", "ADMIN"]);
  const { date: dateParam } = await searchParams;
  const today = todayISO();
  const dateISO = isValidISODate(dateParam) && dateParam <= today ? dateParam : today;

  await connectDB();
  const classFilter = session.role === "TEACHER" ? { classTeacher: session.userId } : {};
  const classes = await Class.find(classFilter)
    .collation({ locale: "en", numericOrdering: true })
    .sort({ academicYear: -1, name: 1, section: 1 })
    .lean();
  const ids = classes.map((c) => c._id);

  const [sheets, counts] = await Promise.all([
    AttendanceSheet.find({ classId: { $in: ids }, date: isoToDate(dateISO) }).lean(),
    Student.aggregate([
      { $match: { isActive: true, currentClass: { $in: ids } } },
      { $group: { _id: "$currentClass", n: { $sum: 1 } } },
    ]),
  ]);
  const sheetByClass = new Map(sheets.map((s) => [String(s.classId), s]));
  const countByClass = new Map(counts.map((r) => [String(r._id), r.n]));

  return (
    <main className={styles.wrap}>
      <header className={styles.header}>
        <div>
          <Link href="/dashboard" className={styles.link}>Dashboard</Link>
          <h1>Attendance</h1>
        </div>
        {session.role === "ADMIN" && (
          <Link href="/dashboard/attendance/alerts" className={styles.link}>Parent alerts log</Link>
        )}
      </header>

      <form method="get" className={styles.dateBar}>
        <label htmlFor="date">Date</label>
        <input id="date" name="date" type="date" max={today} defaultValue={dateISO} />
        <button type="submit" className={styles.secondary}>Go</button>
        <span className={styles.dateLabel}>{formatDate(dateISO)}{dateISO === today ? " (today)" : ""}</span>
      </form>

      <p className={styles.note}>
        Teachers can take today&apos;s attendance and edit it for {EDIT_WINDOW_MINUTES} minutes after submitting. After that, the sheet is locked and only an admin can correct it.
      </p>

      {classes.length === 0 ? (
        <p className={styles.empty}>
          {session.role === "TEACHER"
            ? "You are not the class teacher of any class yet. Ask the admin to assign you under Classes."
            : "No classes yet. Add a class first."}
        </p>
      ) : (
        <ul className={styles.classList}>
          {classes.map((c) => {
            const id = String(c._id);
            const sheet = sheetByClass.get(id);
            const state = getEditState({ role: session.role, dateISO, sheet });
            const absent = sheet ? sheet.records.filter((r) => r.status === "ABSENT").length : 0;

            let status;
            if (!sheet) status = { text: state.canEdit ? "Not taken yet" : "No attendance recorded", tone: state.canEdit ? "warn" : "muted" };
            else if (state.canEdit && !state.adminOverride) status = { text: `Submitted, editable until ${formatTime(state.closesAt)}`, tone: "ok" };
            else status = { text: "Submitted and locked", tone: "muted" };

            return (
              <li key={id} className={styles.classCard}>
                <div>
                  <h2>Class {c.name}-{c.section}</h2>
                  <p className={styles.note}>{countByClass.get(id) ?? 0} students, {c.academicYear}</p>
                </div>
                <div className={styles.cardStatus}>
                  <span className={`${styles.chip} ${styles[status.tone]}`}>{status.text}</span>
                  {sheet && <span className={styles.note}>{absent} absent</span>}
                </div>
                <Link href={`/dashboard/attendance/${id}?date=${dateISO}`} className={styles.primary}>
                  {sheet ? (state.canEdit ? "Open" : "View") : state.canEdit ? "Take attendance" : "View"}
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </main>
  );
}
