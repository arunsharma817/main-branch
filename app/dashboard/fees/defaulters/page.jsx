import Link from "next/link";
import { formatDate } from "@/lib/attendance-rules";
import { connectDB } from "@/lib/db";
import { getDefaulters, parseFilters } from "@/lib/defaulters";
import { formatINR, paiseToInput } from "@/lib/money";
import { requireSession } from "@/lib/session";
import { Class } from "@/models/Class";
import { FeeLedger } from "@/models/FeeLedger";
import PrintButton from "../print-button";
import styles from "../fees.module.css";

export const metadata = { title: "Fee defaulters" };
const SHOWN = 500;
const iso = (d) => new Date(d).toISOString().slice(0, 10);

export default async function DefaultersPage({ searchParams }) {
  await requireSession(["ADMIN"]);
  const sp = await searchParams;
  const filters = await parseFilters(sp);
  await connectDB();

  const [years, classes, report] = await Promise.all([
    FeeLedger.distinct("academicYear"),
    Class.find().collation({ locale: "en", numericOrdering: true }).sort({ academicYear: -1, name: 1, section: 1 }).lean(),
    getDefaulters(filters),
  ]);
  const yearList = [...new Set([...years, ...(filters.year ? [filters.year] : [])])].sort().reverse();
  const { rows, totals } = report;
  const shown = rows.slice(0, SHOWN);

  const qs = new URLSearchParams();
  if (filters.year) qs.set("year", filters.year);
  if (filters.classId) qs.set("classId", filters.classId);
  if (filters.minDays) qs.set("minDays", String(filters.minDays));
  if (filters.minAmount) qs.set("minAmount", paiseToInput(filters.minAmount));
  if (filters.q) qs.set("q", filters.q);
  const filtered = Boolean(filters.classId || filters.minDays || filters.minAmount || filters.q);

  return (
    <main className={styles.wrap}>
      <div className={styles.noPrint}><Link href="/dashboard/fees" className={styles.link}>Fees</Link></div>
      <h1>Fee defaulters</h1>
      <p className={styles.note}>
        Students with fees past their due date, as of {formatDate(report.today)}{filters.year ? `, academic year ${filters.year}` : ""}. Fees not yet due are not counted.
      </p>

      <form method="get" className={`${styles.bar} ${styles.noPrint}`} role="search">
        <label htmlFor="year" className={styles.sr}>Academic year</label>
        <select id="year" name="year" defaultValue={filters.year ?? ""}>
          {yearList.length === 0 && <option value="">No fees yet</option>}
          {yearList.map((y) => <option key={y} value={y}>{y}</option>)}
        </select>
        <label htmlFor="classId" className={styles.sr}>Class</label>
        <select id="classId" name="classId" defaultValue={filters.classId}>
          <option value="">All classes</option>
          {classes.map((c) => <option key={String(c._id)} value={String(c._id)}>{c.name}-{c.section} ({c.academicYear})</option>)}
        </select>
        <label htmlFor="minDays" className={styles.sr}>Overdue for at least</label>
        <select id="minDays" name="minDays" defaultValue={String(filters.minDays)}>
          <option value="0">Any time overdue</option>
          <option value="30">30+ days</option>
          <option value="60">60+ days</option>
          <option value="90">90+ days</option>
        </select>
        <label htmlFor="minAmount" className={styles.sr}>Minimum overdue amount</label>
        <input id="minAmount" name="minAmount" inputMode="decimal" placeholder="Min. amount (₹)" defaultValue={filters.minAmount ? paiseToInput(filters.minAmount) : ""} />
        <label htmlFor="q" className={styles.sr}>Search</label>
        <input id="q" name="q" placeholder="Name or admission no." defaultValue={filters.q} />
        <button type="submit" className={styles.primary}>Show</button>
        {filtered && <Link href="/dashboard/fees/defaulters" className={styles.link}>Clear</Link>}
      </form>
      <div className={`${styles.bar} ${styles.noPrint}`}>
        <a href={`/api/fees/defaulters?${qs}`} className={styles.secondary} style={{ textDecoration: "none" }}>Download CSV</a>
        <PrintButton label="Print report" />
      </div>

      <ul className={styles.stats}>
        <li className={`${styles.stat} ${totals.students ? styles.statBad : ""}`}><span>Students with overdue fees</span><strong>{totals.students}</strong></li>
        <li className={`${styles.stat} ${totals.overdue ? styles.statBad : ""}`}><span>Total overdue</span><strong>{formatINR(totals.overdue)}</strong></li>
        <li className={styles.stat}><span>1 to 30 days</span><strong>{formatINR(totals.buckets.d1_30)}</strong></li>
        <li className={styles.stat}><span>31 to 60 days</span><strong>{formatINR(totals.buckets.d31_60)}</strong></li>
        <li className={styles.stat}><span>61 to 90 days</span><strong>{formatINR(totals.buckets.d61_90)}</strong></li>
        <li className={styles.stat}><span>Over 90 days</span><strong>{formatINR(totals.buckets.d90plus)}</strong></li>
      </ul>

      {rows.length === 0 ? (
        <p className={styles.empty}>{filters.year ? (filtered ? "No students match these filters." : "No student has overdue fees.") : "No fees have been generated yet."}</p>
      ) : (
        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>Student</th><th>Class</th><th>Parent contact</th>
                <th className={styles.num}>Overdue</th><th>Oldest due</th>
                <th className={styles.num}>1-30</th><th className={styles.num}>31-60</th><th className={styles.num}>61-90</th><th className={styles.num}>90+</th>
                <th>Last payment</th><th className={styles.noPrint}><span className={styles.sr}>Ledger</span></th>
              </tr>
            </thead>
            <tbody>
              {shown.map((r) => (
                <tr key={r.studentId}>
                  <td><strong>{r.name}</strong><br /><span className={styles.note}>{r.admissionNo}</span></td>
                  <td>{r.className}</td>
                  <td>{r.parents.length ? r.parents.slice(0, 2).map((p, i) => <div key={i}>{p.name}, {p.phone}</div>) : <span className={styles.note}>No parent linked</span>}</td>
                  <td className={styles.num}><strong>{formatINR(r.overdue)}</strong><br /><span className={styles.note}>{r.installments} {r.installments === 1 ? "instalment" : "instalments"}</span></td>
                  <td>{formatDate(iso(r.oldestDue))}<br /><span className={styles.note}>{r.maxDays} days ago</span></td>
                  <td className={styles.num}>{r.buckets.d1_30 ? formatINR(r.buckets.d1_30) : "-"}</td>
                  <td className={styles.num}>{r.buckets.d31_60 ? formatINR(r.buckets.d31_60) : "-"}</td>
                  <td className={styles.num}>{r.buckets.d61_90 ? formatINR(r.buckets.d61_90) : "-"}</td>
                  <td className={styles.num}>{r.buckets.d90plus ? formatINR(r.buckets.d90plus) : "-"}</td>
                  <td>{r.lastPayment ? formatDate(iso(r.lastPayment)) : "Never"}</td>
                  <td className={styles.noPrint}><Link href={`/dashboard/fees/students/${r.studentId}`} className={styles.link}>Ledger</Link></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {rows.length > SHOWN && <p className={styles.note}>Showing the first {SHOWN} of {rows.length}. The CSV has all of them.</p>}
    </main>
  );
}
