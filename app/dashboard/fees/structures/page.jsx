import Link from "next/link";
import { connectDB } from "@/lib/db";
import { FREQUENCIES } from "@/lib/fee-calendar";
import { formatINR } from "@/lib/money";
import { requireSession } from "@/lib/session";
import { Class } from "@/models/Class";
import { FeeHead } from "@/models/FeeHead";
import { FeeStructure } from "@/models/FeeStructure";
import DeleteButton from "../delete-button";
import { deleteStructure } from "./actions";
import styles from "../fees.module.css";

export const metadata = { title: "Fee structures" };

export default async function StructuresPage() {
  await requireSession(["ADMIN"]);
  await connectDB();
  const [structures, classes, heads] = await Promise.all([
    FeeStructure.find().lean(),
    Class.find().collation({ locale: "en", numericOrdering: true }).sort({ academicYear: -1, name: 1, section: 1 }).lean(),
    FeeHead.find().lean(),
  ]);
  const classById = new Map(classes.map((c) => [String(c._id), c]));
  const headName = new Map(heads.map((h) => [String(h._id), h.name]));
  const rows = structures
    .map((s) => ({ s, cls: classById.get(String(s.classId)) }))
    .filter((r) => r.cls)
    .sort((a, b) => classes.indexOf(a.cls) - classes.indexOf(b.cls));

  return (
    <main className={styles.wrap}>
      <header className={styles.header}>
        <div>
          <Link href="/dashboard/fees" className={styles.link}>Fees</Link>
          <h1>Fee structures</h1>
        </div>
        <Link href="/dashboard/fees/structures/new" className={styles.primary}>Add structure</Link>
      </header>
      <p className={styles.note}>The fee heads, amounts and frequency for each class. Changing a structure does not change fees already generated.</p>

      {rows.length === 0 ? (
        <p className={styles.empty}>No fee structures yet. Add fee heads and a calendar first, then a structure for each class.</p>
      ) : (
        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <thead><tr><th>Class</th><th>Fees</th><th><span className={styles.sr}>Actions</span></th></tr></thead>
            <tbody>
              {rows.map(({ s, cls }) => {
                const id = String(s._id);
                return (
                  <tr key={id}>
                    <td><strong>{cls.name}-{cls.section}</strong><br /><span className={styles.note}>{cls.academicYear}</span></td>
                    <td>
                      {s.lines.map((l, i) => (
                        <div key={i}>{headName.get(String(l.head)) ?? "Removed head"}: {formatINR(l.amount)} {FREQUENCIES[l.frequency].toLowerCase()}</div>
                      ))}
                    </td>
                    <td className={styles.rowActions}>
                      <Link href={`/dashboard/fees/structures/${id}`} className={styles.link}>Edit</Link>
                      <DeleteButton action={deleteStructure.bind(null, id)} label={`the structure for Class ${cls.name}-${cls.section}`} />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </main>
  );
}
