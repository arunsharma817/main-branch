import { STATUSES, formatDate } from "@/lib/attendance-rules";
import { studentStats } from "@/lib/dashboard-stats";
import { requireSession } from "@/lib/session";
import StatCard from "./stat-card";
import styles from "./dashboard.module.css";

export default async function StudentView() {
  const session = await requireSession(["STUDENT"]);
  const s = await studentStats(session.userId);
  if (!s) return <p className={styles.quiet}>Your account isn&apos;t linked to a student record yet. Please contact the school office.</p>;

  return (
    <>
      <ul className={styles.grid}>
        <li><StatCard label="Class" value={s.className} sub={s.academicYear} /></li>
        <li><StatCard label="Admission number" value={s.admissionNo} /></li>
        <li><StatCard label="Attendance today" value={s.off ? "Weekly off" : s.status ? STATUSES[s.status] : "Not marked yet"} tone={s.status === "ABSENT" ? "bad" : s.status === "PRESENT" ? "good" : undefined} /></li>
      </ul>
      <p className={styles.quiet}>As of {formatDate(s.today)}.</p>
    </>
  );
}
