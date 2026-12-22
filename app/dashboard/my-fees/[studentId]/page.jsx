import Link from "next/link";
import { isValidObjectId } from "mongoose";
import { notFound } from "next/navigation";
import { formatDate, todayISO } from "@/lib/attendance-rules";
import { connectDB } from "@/lib/db";
import { PAYMENT_MODES } from "@/lib/fee-calendar";
import { loadLedger } from "@/lib/fee-engine";
import { formatINR } from "@/lib/money";
import { parentOwnsStudent } from "@/lib/parent-access";
import { gatewayConfigured } from "@/lib/payment-gateway";
import { requireSession } from "@/lib/session";
import { Student } from "@/models/Student";
import PayForm from "./pay-form";
import styles from "../../fees/fees.module.css";

export const metadata = { title: "Fees" };
const iso = (d) => new Date(d).toISOString().slice(0, 10);

export default async function ChildFeesPage({ params }) {
  const session = await requireSession(["PARENT"]);
  const { studentId } = await params;
  if (!isValidObjectId(studentId) || !(await parentOwnsStudent(session.userId, studentId))) notFound();

  await connectDB();
  const student = await Student.findById(studentId).populate("currentClass", "name section academicYear").lean();
  if (!student?.currentClass) notFound();
  const year = student.currentClass.academicYear;
  const { installments, statement, summary } = await loadLedger(studentId, year);
  const payments = statement.filter((e) => e.type === "PAYMENT");

  return (
    <main className={styles.wrap}>
      <Link href="/dashboard/my-fees" className={styles.link}>Fees and payments</Link>
      <h1>{student.name}</h1>
      <p className={styles.note}>Class {student.currentClass.name}-{student.currentClass.section}, academic year {year}. As of {formatDate(todayISO())}.</p>

      {installments.length === 0 ? (
        <p className={styles.empty}>No fees have been generated for this year yet. Please contact the school office.</p>
      ) : (
        <>
          <ul className={styles.stats}>
            <li className={styles.stat}><span>Net fees</span><strong>{formatINR(summary.net)}</strong></li>
            <li className={styles.stat}><span>Paid</span><strong>{formatINR(summary.paid)}</strong></li>
            <li className={`${styles.stat} ${summary.overdue > 0 ? styles.statBad : ""}`}><span>Overdue</span><strong>{formatINR(summary.overdue)}</strong></li>
            <li className={styles.stat}><span>{summary.balance < 0 ? "Paid in advance" : "Balance"}</span><strong>{formatINR(Math.abs(summary.balance))}</strong></li>
          </ul>

          <h2>Pay online</h2>
          {summary.balance <= 0 ? (
            <p className={styles.note}>Nothing is due. Thank you.</p>
          ) : gatewayConfigured() ? (
            <PayForm studentId={studentId} dueNow={summary.dueNow} balance={summary.balance} />
          ) : (
            <p className={styles.note}>Online payment is not available yet. Please pay at the school office.</p>
          )}

          <h2>Instalments</h2>
          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <thead><tr><th>Fee</th><th>Period</th><th>Due</th><th className={styles.num}>Amount</th><th className={styles.num}>Balance</th><th>Status</th></tr></thead>
              <tbody>
                {installments.map((r) => (
                  <tr key={`${r.head}|${r.periodKey}`}>
                    <td>{r.headName}</td>
                    <td>{r.periodLabel}</td>
                    <td>{formatDate(iso(r.dueDate))}</td>
                    <td className={styles.num}>{formatINR(r.net)}</td>
                    <td className={styles.num}>{formatINR(r.balance)}</td>
                    <td><span className={`${styles.chip} ${styles[r.status === "Due today" ? "Due" : r.status]}`}>{r.status}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <h2>Payments and receipts</h2>
          {payments.length === 0 ? (
            <p className={styles.empty}>No payments yet.</p>
          ) : (
            <div className={styles.tableWrap}>
              <table className={styles.table}>
                <thead><tr><th>Date</th><th>Receipt</th><th>Mode</th><th className={styles.num}>Amount</th><th><span className={styles.sr}>Download</span></th></tr></thead>
                <tbody>
                  {payments.map((p) => (
                    <tr key={String(p._id)}>
                      <td>{formatDate(iso(p.receivedOn ?? p.createdAt))}</td>
                      <td>{p.receiptNo}{p.reversed ? " (cancelled)" : ""}</td>
                      <td>{PAYMENT_MODES[p.paymentMode] ?? p.paymentMode}</td>
                      <td className={styles.num}>{formatINR(-p.amount)}</td>
                      <td><a href={`/api/fees/receipts/${p._id}`} target="_blank" rel="noopener noreferrer" className={styles.link}>Receipt (PDF)</a></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </main>
  );
}
