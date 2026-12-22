import Link from "next/link";
import { loadLedger } from "@/lib/fee-engine";
import { formatINR } from "@/lib/money";
import { childrenOf } from "@/lib/parent-access";
import { requireSession } from "@/lib/session";
import styles from "../fees/fees.module.css";

export const metadata = { title: "Fees and payments" };

export default async function MyFeesPage() {
  const session = await requireSession(["PARENT"]);
  const { children } = await childrenOf(session.userId);

  const rows = [];
  for (const c of children) {
    const year = c.currentClass?.academicYear;
    const ledger = year ? await loadLedger(c._id, year) : null;
    rows.push({ c, year, summary: ledger?.installments.length ? ledger.summary : null });
  }

  return (
    <main className={styles.wrap}>
      <h1>Fees and payments</h1>
      {rows.length === 0 ? (
        <p className={styles.empty}>No children are linked to your account yet. Please contact the school office.</p>
      ) : (
        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <thead>
              <tr><th>Student</th><th>Class</th><th className={styles.num}>Overdue</th><th className={styles.num}>Balance</th><th><span className={styles.sr}>Open</span></th></tr>
            </thead>
            <tbody>
              {rows.map(({ c, summary }) => (
                <tr key={String(c._id)}>
                  <td><strong>{c.name}</strong></td>
                  <td>{c.currentClass ? `${c.currentClass.name}-${c.currentClass.section}` : "-"}</td>
                  <td className={styles.num}>{summary ? formatINR(summary.overdue) : "-"}</td>
                  <td className={styles.num}>{summary ? formatINR(Math.max(0, summary.balance)) : "No fees yet"}</td>
                  <td><Link href={`/dashboard/my-fees/${c._id}`} className={styles.link}>View and pay</Link></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </main>
  );
}
