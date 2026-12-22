import Link from "next/link";
import { isValidObjectId } from "mongoose";
import { notFound } from "next/navigation";
import { formatDate, todayISO } from "@/lib/attendance-rules";
import { connectDB } from "@/lib/db";
import { loadLedger } from "@/lib/fee-engine";
import { formatINR } from "@/lib/money";
import { requireSession } from "@/lib/session";
import { Class } from "@/models/Class";
import { FeeLedger } from "@/models/FeeLedger";
import { Student } from "@/models/Student";
import { PAYMENT_MODES } from "@/lib/fee-calendar";
import { recordPayment, reversePaymentAction } from "./actions";
import PaymentForm from "./payment-form";
import ReverseForm from "./reverse-form";
import styles from "../../fees.module.css";

export const metadata = { title: "Student fee ledger" };
const iso = (d) => new Date(d).toISOString().slice(0, 10);

export default async function StudentLedgerPage({ params, searchParams }) {
  await requireSession(["ADMIN"]);
  const { id } = await params;
  const { year } = await searchParams;
  if (!isValidObjectId(id)) notFound();

  await connectDB();
  const student = await Student.findById(id).lean();
  if (!student) notFound();
  const cls = await Class.findById(student.currentClass).lean();

  const years = new Set(await FeeLedger.distinct("academicYear", { student: id }));
  if (cls) years.add(cls.academicYear);
  const yearList = [...years].sort().reverse();
  const academicYear = yearList.includes(year) ? year : yearList[0];

  if (!academicYear) {
    return (
      <main className={styles.wrap}>
        <Link href="/dashboard/fees/students" className={styles.link}>Student ledgers</Link>
        <h1>{student.name}</h1>
        <p className={styles.empty}>This student has no class yet, so there are no fees.</p>
      </main>
    );
  }

  const { installments, statement, summary } = await loadLedger(id, academicYear);
  const today = todayISO();

  return (
    <main className={styles.wrap}>
      <Link href="/dashboard/fees/students" className={styles.link}>Student ledgers</Link>
      <h1>{student.name}</h1>
      <p className={styles.note}>
        Admission no. {student.admissionNo}{cls ? `, Class ${cls.name}-${cls.section}` : ""}
      </p>

      {yearList.length > 1 && (
        <form method="get" className={styles.bar}>
          <label htmlFor="year">Academic year</label>
          <select id="year" name="year" defaultValue={academicYear}>{yearList.map((y) => <option key={y}>{y}</option>)}</select>
          <button type="submit" className={styles.secondary}>Show</button>
        </form>
      )}
      <p className={styles.note}>Academic year {academicYear}. As of {formatDate(today)}.</p>

      <ul className={styles.stats}>
        <li className={styles.stat}><span>Fees (before concessions)</span><strong>{formatINR(summary.gross)}</strong></li>
        <li className={styles.stat}><span>Concessions</span><strong>{formatINR(summary.discount)}</strong></li>
        <li className={styles.stat}><span>Net payable</span><strong>{formatINR(summary.net)}</strong></li>
        <li className={styles.stat}><span>Paid</span><strong>{formatINR(summary.paid)}</strong></li>
        <li className={`${styles.stat} ${summary.overdue > 0 ? styles.statBad : ""}`}><span>Overdue</span><strong>{formatINR(summary.overdue)}</strong></li>
        <li className={styles.stat}><span>Upcoming</span><strong>{formatINR(summary.upcoming)}</strong></li>
        <li className={styles.stat}><span>{summary.balance < 0 ? "Paid in advance" : "Balance"}</span><strong>{formatINR(Math.abs(summary.balance))}</strong></li>
      </ul>

      <h2>Instalments</h2>
      {installments.length === 0 ? (
        <p className={styles.empty}>No fees generated for this year yet. Use Generate fees for the student&apos;s class.</p>
      ) : (
        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <thead>
              <tr><th>Fee</th><th>Period</th><th>Due</th><th className={styles.num}>Fee</th><th className={styles.num}>Concession</th><th className={styles.num}>Net</th><th className={styles.num}>Paid</th><th className={styles.num}>Balance</th><th>Status</th></tr>
            </thead>
            <tbody>
              {installments.map((r) => (
                <tr key={`${r.head}|${r.periodKey}`}>
                  <td>{r.headName}</td>
                  <td>{r.periodLabel}</td>
                  <td>{formatDate(iso(r.dueDate))}</td>
                  <td className={styles.num}>{formatINR(r.gross)}</td>
                  <td className={styles.num}>{r.discount ? `-${formatINR(r.discount)}` : "-"}</td>
                  <td className={styles.num}>{formatINR(r.net)}</td>
                  <td className={styles.num}>{formatINR(r.paid)}</td>
                  <td className={styles.num}>{formatINR(r.balance)}</td>
                  <td><span className={`${styles.chip} ${styles[r.status === "Due today" ? "Due" : r.paid > 0 && r.balance > 0 && r.status === "Upcoming" ? "Partial" : r.status]}`}>{r.status}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <h2>Record a payment</h2>
      {summary.balance > 0 ? (
        <PaymentForm action={recordPayment.bind(null, id, academicYear)} today={today} balanceLabel={formatINR(summary.balance)} />
      ) : (
        <p className={styles.note}>Nothing is outstanding for this year.</p>
      )}

      <h2>Statement</h2>
      {statement.length === 0 ? (
        <p className={styles.empty}>No entries yet.</p>
      ) : (
        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <thead>
              <tr><th>Recorded</th><th>Entry</th><th className={styles.num}>Amount</th><th className={styles.num}>Running balance</th><th><span className={styles.sr}>Actions</span></th></tr>
            </thead>
            <tbody>
              {statement.map((e) => {
                const label =
                  e.type === "CHARGE" ? `${e.headName}, ${e.periodLabel}`
                  : e.type === "CONCESSION" ? `Concession: ${e.concessionName} on ${e.headName}, ${e.periodLabel}`
                  : e.type === "CONCESSION_REVERSAL" ? `Concession revoked: ${e.concessionName} on ${e.headName}, ${e.periodLabel}`
                  : e.type === "PAYMENT" ? `Payment, receipt ${e.receiptNo}, ${PAYMENT_MODES[e.paymentMode] ?? e.paymentMode}${e.reference ? ` (${e.reference})` : ""}, received ${formatDate(iso(e.receivedOn))}${e.reversed ? ", reversed" : ""}`
                  : `Payment reversed, receipt ${e.receiptNo}: ${e.note}`;
                return (
                  <tr key={String(e._id)}>
                    <td>{formatDate(iso(e.createdAt))}</td>
                    <td>{label}</td>
                    <td className={styles.num}>{e.amount < 0 ? `-${formatINR(-e.amount)}` : formatINR(e.amount)}</td>
                    <td className={styles.num}>{formatINR(e.running)}</td>
                    <td>
                      {e.type === "PAYMENT" && (
                        <a href={`/api/fees/receipts/${e._id}`} target="_blank" rel="noopener noreferrer" className={styles.link}>Receipt (PDF)</a>
                      )}
                      {e.type === "PAYMENT" && !e.reversed && <ReverseForm action={reversePaymentAction.bind(null, String(e._id), id)} online={e.paymentMode === "ONLINE"} />}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      <p className={styles.note}>Entries are never edited or deleted. A mistake is fixed with a reversing entry, so the history stays complete.</p>
    </main>
  );
}
