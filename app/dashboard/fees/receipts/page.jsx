import Link from "next/link";
import { formatDate, isValidISODate, isoToDate, todayISO } from "@/lib/attendance-rules";
import { connectDB } from "@/lib/db";
import { PAYMENT_MODES } from "@/lib/fee-calendar";
import { formatINR } from "@/lib/money";
import { requireSession } from "@/lib/session";
import { Class } from "@/models/Class";
import { FeeLedger } from "@/models/FeeLedger";
import "@/models/Student";
import PrintButton from "../print-button";
import styles from "../fees.module.css";

export const metadata = { title: "Receipts register" };
const LIMIT = 500;
const iso = (d) => new Date(d).toISOString().slice(0, 10);

export default async function ReceiptsPage({ searchParams }) {
  await requireSession(["ADMIN"]);
  const sp = await searchParams;
  const today = todayISO();
  let from = isValidISODate(sp.from) ? sp.from : today;
  let to = isValidISODate(sp.to) ? sp.to : from;
  if (to < from) [from, to] = [to, from];
  if (to > today) to = today;

  await connectDB();
  const pays = await FeeLedger.find({ type: "PAYMENT", receivedOn: { $gte: isoToDate(from), $lte: isoToDate(to) } })
    .sort({ receivedOn: -1, createdAt: -1 })
    .limit(LIMIT)
    .populate("student", "name admissionNo")
    .lean();

  const [reversals, classes] = await Promise.all([
    FeeLedger.find({ type: "PAYMENT_REVERSAL", reverses: { $in: pays.map((p) => p._id) } }).select("reverses").lean(),
    Class.find({ _id: { $in: pays.map((p) => p.classId).filter(Boolean) } }).select("name section").lean(),
  ]);
  const reversed = new Set(reversals.map((r) => String(r.reverses)));
  const className = new Map(classes.map((c) => [String(c._id), `${c.name}-${c.section}`]));

  const byMode = new Map();
  let total = 0, count = 0;
  for (const p of pays) {
    if (reversed.has(String(p._id))) continue;
    const m = p.paymentMode ?? "OTHER";
    byMode.set(m, (byMode.get(m) ?? 0) - p.amount);
    total -= p.amount;
    count++;
  }

  const range = from === to ? formatDate(from) : `${formatDate(from)} to ${formatDate(to)}`;

  return (
    <main className={styles.wrap}>
      <div className={styles.noPrint}>
        <Link href="/dashboard/fees" className={styles.link}>Fees</Link>
      </div>
      <h1>Receipts register</h1>
      <p className={styles.note}>Payments received {range}. Cancelled receipts are listed but not counted.</p>

      <form method="get" className={`${styles.bar} ${styles.noPrint}`}>
        <label htmlFor="from">From</label>
        <input id="from" name="from" type="date" max={today} defaultValue={from} />
        <label htmlFor="to">To</label>
        <input id="to" name="to" type="date" max={today} defaultValue={to} />
        <button type="submit" className={styles.secondary}>Show</button>
        <PrintButton />
      </form>

      <ul className={styles.stats}>
        <li className={styles.stat}><span>Total collected</span><strong>{formatINR(total)}</strong></li>
        <li className={styles.stat}><span>Receipts</span><strong>{count}</strong></li>
        {[...byMode].sort((a, b) => b[1] - a[1]).map(([m, amt]) => (
          <li key={m} className={styles.stat}><span>{PAYMENT_MODES[m] ?? m}</span><strong>{formatINR(amt)}</strong></li>
        ))}
      </ul>

      {pays.length === 0 ? (
        <p className={styles.empty}>No payments in this period.</p>
      ) : (
        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <thead>
              <tr><th>Date</th><th>Receipt</th><th>Student</th><th>Class</th><th>Mode</th><th>Reference</th><th className={styles.num}>Amount</th><th className={styles.noPrint}><span className={styles.sr}>PDF</span></th></tr>
            </thead>
            <tbody>
              {pays.map((p) => {
                const cancelled = reversed.has(String(p._id));
                return (
                  <tr key={String(p._id)} style={cancelled ? { color: "#7a828f", textDecoration: "line-through" } : undefined}>
                    <td>{formatDate(iso(p.receivedOn))}</td>
                    <td>{p.receiptNo}{cancelled ? " (cancelled)" : ""}</td>
                    <td>{p.student?.name ?? "-"}<br /><span className={styles.note}>{p.student?.admissionNo}</span></td>
                    <td>{className.get(String(p.classId)) ?? "-"}</td>
                    <td>{PAYMENT_MODES[p.paymentMode] ?? p.paymentMode}</td>
                    <td>{p.reference || "-"}</td>
                    <td className={styles.num}>{formatINR(-p.amount)}</td>
                    <td className={styles.noPrint}><a href={`/api/fees/receipts/${p._id}`} target="_blank" rel="noopener noreferrer" className={styles.link}>PDF</a></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      {pays.length === LIMIT && <p className={styles.note}>Showing the latest {LIMIT} payments. Narrow the dates to see the rest.</p>}
    </main>
  );
}
