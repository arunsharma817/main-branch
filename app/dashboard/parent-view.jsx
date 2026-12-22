import Link from "next/link";
import { formatDate } from "@/lib/attendance-rules";
import { parentStats } from "@/lib/dashboard-stats";
import { STATUSES } from "@/lib/attendance-rules";
import { formatINR } from "@/lib/money";
import { requireSession } from "@/lib/session";
import styles from "./dashboard.module.css";

const TONE = { PRESENT: "good", LATE: "warn", ABSENT: "bad", LEAVE: "muted" };

export default async function ParentView() {
  const session = await requireSession(["PARENT"]);
  const s = await parentStats(session.userId);

  if (s.children.length === 0) {
    return <p className={styles.quiet}>No children are linked to your account yet. Please contact the school office.</p>;
  }

  return (
    <>
      <section aria-labelledby="p-h">
        <h2 id="p-h" className={styles.sectionTitle}>Today</h2>
        <ul className={styles.cards}>
          {s.children.map((c) => (
            <li key={c.id} className={styles.card}>
              <div>
                <h3 className={styles.cardTitle}>{c.name}</h3>
                <p className={styles.quiet}>Class {c.className}</p>
              </div>
              <div>
                <p className={styles.miniLabel}>Attendance</p>
                {s.off ? <span className={`${styles.chip} ${styles.muted}`}>Weekly off</span>
                  : c.today ? <span className={`${styles.chip} ${styles[TONE[c.today]]}`}>{STATUSES[c.today]}</span>
                  : <span className={`${styles.chip} ${styles.muted}`}>Not marked yet</span>}
              </div>
              <div>
                <p className={styles.miniLabel}>Fees</p>
                {!c.fees ? <span className={styles.quiet}>No fees generated yet</span>
                  : c.fees.overdue > 0 ? <span className={`${styles.chip} ${styles.bad}`}>{formatINR(c.fees.overdue)} overdue</span>
                  : c.fees.balance > 0 ? <span className={`${styles.chip} ${styles.warn}`}>{formatINR(c.fees.balance)} to pay later</span>
                  : <span className={`${styles.chip} ${styles.good}`}>No dues</span>}
              </div>
            </li>
          ))}
        </ul>
      </section>
      <p><Link href="/dashboard/my-fees" className={styles.button}>Fees and payments</Link> <Link href="/dashboard/children" className={styles.button}>My children</Link></p>
      <p className={styles.quiet}>As of {formatDate(s.today)}.</p>
    </>
  );
}
