import Link from "next/link";
import { formatDate, formatTime } from "@/lib/attendance-rules";
import { teacherStats } from "@/lib/dashboard-stats";
import { requireSession } from "@/lib/session";
import StatCard from "./stat-card";
import styles from "./dashboard.module.css";

export default async function TeacherView() {
  const session = await requireSession(["TEACHER"]);
  const s = await teacherStats(session.userId);

  if (s.classes.length === 0) {
    return <p className={styles.quiet}>You are not the class teacher of any class yet. Ask the admin to assign you under Classes.</p>;
  }

  return (
    <>
      <section aria-labelledby="t-sum">
        <h2 id="t-sum" className={styles.sectionTitle}>Today</h2>
        {s.off && <p className={styles.quiet}>Today is a weekly off day. Attendance isn&apos;t taken.</p>}
        <ul className={styles.grid}>
          <li><StatCard label="My classes" value={s.classes.length} href="/dashboard/attendance" /></li>
          <li><StatCard label="My students" value={s.totalStudents} /></li>
          <li><StatCard label="Attendance pending" value={s.pending} sub={s.pending ? "Classes not taken yet" : "All done"} tone={s.pending ? "warn" : "good"} href="/dashboard/attendance" /></li>
          <li><StatCard label="Absent today" value={s.absentTotal} tone={s.absentTotal ? "bad" : undefined} /></li>
        </ul>
      </section>

      <section aria-labelledby="t-classes">
        <h2 id="t-classes" className={styles.sectionTitle}>My classes</h2>
        <ul className={styles.cards}>
          {s.classes.map((c) => (
            <li key={c.id} className={styles.card}>
              <div>
                <h3 className={styles.cardTitle}>Class {c.label}</h3>
                <p className={styles.quiet}>{c.students} students</p>
              </div>
              <div>
                {c.weeklyOff ? <span className={`${styles.chip} ${styles.muted}`}>Weekly off</span>
                  : !c.hasSheet ? <span className={`${styles.chip} ${styles.warn}`}>Not taken yet</span>
                  : c.locked ? <span className={`${styles.chip} ${styles.muted}`}>Submitted and locked</span>
                  : <span className={`${styles.chip} ${styles.good}`}>Submitted, editable until {formatTime(c.closesAt)}</span>}
                {c.counts && <p className={styles.quiet}>Present {c.counts.PRESENT + c.counts.LATE}, absent {c.counts.ABSENT}, leave {c.counts.LEAVE}</p>}
              </div>
              <Link href={`/dashboard/attendance/${c.id}`} className={styles.button}>
                {c.hasSheet ? (c.locked ? "View" : "Open") : "Take attendance"}
              </Link>
            </li>
          ))}
        </ul>
      </section>

      {s.classes.some((c) => c.absent.length > 0) && (
        <section aria-labelledby="t-abs">
          <h2 id="t-abs" className={styles.sectionTitle}>Absent today</h2>
          <ul className={styles.plain}>
            {s.classes.flatMap((c) => c.absent.map((a) => <li key={a.id}>{a.name}, Class {c.label}{a.note ? ` (${a.note})` : ""}</li>))}
          </ul>
        </section>
      )}
      <p className={styles.quiet}>As of {formatDate(s.today)}. You can edit attendance for {s.windowMinutes} minutes after submitting.</p>
    </>
  );
}
