import { formatDate } from "@/lib/attendance-rules";
import { adminStats } from "@/lib/dashboard-stats";
import { formatINR } from "@/lib/money";
import StatCard from "./stat-card";
import styles from "./dashboard.module.css";

const n = (v) => new Intl.NumberFormat("en-IN").format(v);

export default async function AdminView() {
  const s = await adminStats();
  const a = s.attendance;
  const f = s.fees;
  const pct = a.marked ? Math.round((a.present / a.marked) * 100) : null;

  const attention = [];
  if (a.pendingClasses > 0) attention.push({ href: "/dashboard/attendance", text: `Attendance not taken yet in ${a.pendingClasses} ${a.pendingClasses === 1 ? "class" : "classes"}` });
  if (f.position?.overdueStudents > 0) attention.push({ href: "/dashboard/fees/defaulters", text: `${f.position.overdueStudents} ${f.position.overdueStudents === 1 ? "student has" : "students have"} overdue fees (${formatINR(f.position.overdue)})` });
  if (s.failedAlerts > 0) attention.push({ href: "/dashboard/attendance/alerts", text: `${s.failedAlerts} parent ${s.failedAlerts === 1 ? "alert" : "alerts"} failed to send in the last 24 hours` });

  return (
    <>
      <section aria-labelledby="attn-h">
        <h2 id="attn-h" className={styles.sectionTitle}>Needs attention</h2>
        {attention.length === 0 ? (
          <p className={styles.quiet}>Nothing needs attention right now.</p>
        ) : (
          <ul className={styles.attention}>
            {attention.map((x) => <li key={x.href}><a href={x.href}>{x.text}</a></li>)}
          </ul>
        )}
      </section>

      <section aria-labelledby="att-h">
        <h2 id="att-h" className={styles.sectionTitle}>Attendance today</h2>
        {s.off ? (
          <p className={styles.quiet}>Today is a weekly off day. Attendance isn&apos;t taken.</p>
        ) : (
          <ul className={styles.grid}>
            <li><StatCard label="Present today" value={n(a.present)} sub={pct === null ? "No attendance taken yet" : `${pct}% of ${n(a.marked)} marked${a.late ? `, ${a.late} late` : ""}`} tone="good" href="/dashboard/attendance" /></li>
            <li><StatCard label="Absent today" value={n(a.absent)} sub={a.absent ? "Parents are alerted" : "None so far"} tone={a.absent ? "bad" : undefined} href="/dashboard/attendance" /></li>
            <li><StatCard label="On leave" value={n(a.leave)} href="/dashboard/attendance" /></li>
            <li><StatCard label="Not marked yet" value={n(a.notMarked)} sub={`${a.classesDone} of ${a.classesNeeded} classes done`} tone={a.pendingClasses ? "warn" : undefined} href="/dashboard/attendance" /></li>
          </ul>
        )}
      </section>

      <section aria-labelledby="fee-h">
        <h2 id="fee-h" className={styles.sectionTitle}>Fees{f.position ? `, ${f.position.year}` : ""}</h2>
        <ul className={styles.grid}>
          <li><StatCard label="Collected today" value={formatINR(f.today.amount)} sub={`${f.today.count} ${f.today.count === 1 ? "receipt" : "receipts"}`} tone="good" href="/dashboard/fees/students" /></li>
          <li><StatCard label="Collected this month" value={formatINR(f.month.amount)} sub={`${f.month.count} ${f.month.count === 1 ? "receipt" : "receipts"}`} href="/dashboard/fees" /></li>
          {f.position ? (
            <>
              <li><StatCard label="Fees pending" value={formatINR(f.position.pending)} sub="Overdue and upcoming" href="/dashboard/fees" /></li>
              <li><StatCard label="Overdue" value={formatINR(f.position.overdue)} sub={`${f.position.overdueStudents} ${f.position.overdueStudents === 1 ? "student" : "students"}`} tone={f.position.overdue ? "bad" : "good"} href="/dashboard/fees/defaulters" /></li>
            </>
          ) : (
            <li><StatCard label="Fees pending" value="-" sub="No fees generated yet" href="/dashboard/fees/generate" /></li>
          )}
        </ul>
      </section>

      <section aria-labelledby="school-h">
        <h2 id="school-h" className={styles.sectionTitle}>School</h2>
        <ul className={styles.grid}>
          <li><StatCard label="Students" value={n(s.totalStudents)} sub="Active" href="/dashboard/students" /></li>
          <li><StatCard label="Classes" value={n(s.totalClasses)} href="/dashboard/classes" /></li>
          <li><StatCard label="Parents" value={n(s.totalParents)} sub="Active" href="/dashboard/parents" /></li>
        </ul>
      </section>
      <p className={styles.quiet}>As of {formatDate(s.today)}.</p>
    </>
  );
}
