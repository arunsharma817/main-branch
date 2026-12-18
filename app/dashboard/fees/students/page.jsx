import Link from "next/link";
import { connectDB } from "@/lib/db";
import { requireSession } from "@/lib/session";
import "@/models/Class";
import { Student } from "@/models/Student";
import styles from "../fees.module.css";

export const metadata = { title: "Student fee ledgers" };

export default async function StudentLedgersPage({ searchParams }) {
  await requireSession(["ADMIN"]);
  const { q = "" } = await searchParams;
  await connectDB();

  const term = String(q).trim();
  const filter = { isActive: true };
  if (term) {
    const rx = new RegExp(term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
    filter.$or = [{ name: rx }, { admissionNo: rx }];
  }
  const students = await Student.find(filter).sort({ name: 1 }).limit(50).populate("currentClass", "name section academicYear").lean();

  return (
    <main className={styles.wrap}>
      <Link href="/dashboard/fees" className={styles.link}>Fees</Link>
      <h1>Student fee ledgers</h1>
      <form method="get" className={styles.bar} role="search">
        <label htmlFor="q" className={styles.sr}>Search students</label>
        <input id="q" name="q" defaultValue={term} placeholder="Search by name or admission number" />
        <button type="submit" className={styles.primary}>Search</button>
        {term && <Link href="/dashboard/fees/students" className={styles.link}>Clear</Link>}
      </form>

      {students.length === 0 ? (
        <p className={styles.empty}>{term ? "No students match your search." : "No students yet."}</p>
      ) : (
        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <thead><tr><th>Admission no.</th><th>Name</th><th>Class</th><th><span className={styles.sr}>Actions</span></th></tr></thead>
            <tbody>
              {students.map((s) => (
                <tr key={String(s._id)}>
                  <td>{s.admissionNo}</td>
                  <td><strong>{s.name}</strong></td>
                  <td>{s.currentClass ? `${s.currentClass.name}-${s.currentClass.section}` : "-"}</td>
                  <td><Link href={`/dashboard/fees/students/${s._id}`} className={styles.link}>Open ledger</Link></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {students.length === 50 && <p className={styles.note}>Showing the first 50. Search to narrow the list.</p>}
    </main>
  );
}
