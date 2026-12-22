import Link from "next/link";
import { connectDB } from "@/lib/db";
import { formatINR } from "@/lib/money";
import { requireSession } from "@/lib/session";
import { Class } from "@/models/Class";
import { FeeLedger } from "@/models/FeeLedger";
import styles from "./fees.module.css";

export const metadata = { title: "Fees" };

const TILES = [
  ["/dashboard/fees/heads", "Fee heads", "Tuition, transport, exam fee..."],
  ["/dashboard/fees/calendar", "Fee calendar", "Due dates, terms and months per year"],
  ["/dashboard/fees/structures", "Fee structures", "Amounts and frequency for each class"],
  ["/dashboard/fees/generate", "Generate fees", "Create each student's charges"],
  ["/dashboard/fees/concessions", "Concessions", "Discounts, scholarships, sibling offers"],
  ["/dashboard/fees/students", "Student ledgers", "Dues, payments and statements"],
  ["/dashboard/fees/defaulters", "Defaulters", "Who owes what, and for how long"],
  ["/dashboard/fees/receipts", "Receipts register", "Day book, totals by payment mode"],
  ["/dashboard/fees/online", "Online payments", "Gateway orders and problems"],
];

export default async function FeesHub({ searchParams }) {
  await requireSession(["ADMIN"]);
  const { year } = await searchParams;
  await connectDB();

  const years = [...new Set((await Class.find().select("academicYear").lean()).map((c) => c.academicYear))].sort().reverse();
  const selected = years.includes(year) ? year : years[0];

  let totals = null;
  if (selected) {
    const by = Object.fromEntries((await FeeLedger.aggregate([{ $match: { academicYear: selected } }, { $group: { _id: "$type", total: { $sum: "$amount" } } }])).map((r) => [r._id, r.total]));
    const gross = by.CHARGE ?? 0;
    const discount = -((by.CONCESSION ?? 0) + (by.CONCESSION_REVERSAL ?? 0));
    const paid = -((by.PAYMENT ?? 0) + (by.PAYMENT_REVERSAL ?? 0));
    totals = { gross, discount, net: gross - discount, paid, outstanding: gross - discount - paid };
  }

  return (
    <main className={styles.wrap}>
      <Link href="/dashboard" className={styles.link}>Dashboard</Link>
      <h1>Fees</h1>

      {selected && (
        <>
          <form method="get" className={styles.bar}>
            <label htmlFor="year">Academic year</label>
            <select id="year" name="year" defaultValue={selected}>{years.map((y) => <option key={y}>{y}</option>)}</select>
            <button type="submit" className={styles.secondary}>Show</button>
          </form>
          <ul className={styles.stats}>
            <li className={styles.stat}><span>Fees generated</span><strong>{formatINR(totals.gross)}</strong></li>
            <li className={styles.stat}><span>Concessions</span><strong>{formatINR(totals.discount)}</strong></li>
            <li className={styles.stat}><span>Net payable</span><strong>{formatINR(totals.net)}</strong></li>
            <li className={styles.stat}><span>Collected</span><strong>{formatINR(totals.paid)}</strong></li>
            <li className={styles.stat}><span>Outstanding</span><strong>{formatINR(totals.outstanding)}</strong></li>
          </ul>
        </>
      )}

      <p className={styles.note}>Set up in this order: fee heads, fee calendar, fee structures, then generate fees.</p>
      <ul className={styles.tiles}>
        {TILES.map(([href, title, text]) => (
          <li key={href}><Link href={href} className={styles.tile}><strong>{title}</strong><span>{text}</span></Link></li>
        ))}
      </ul>
    </main>
  );
}
