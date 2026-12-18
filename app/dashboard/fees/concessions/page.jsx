import Link from "next/link";
import { connectDB } from "@/lib/db";
import { formatINR } from "@/lib/money";
import { requireSession } from "@/lib/session";
import { Concession } from "@/models/Concession";
import { FeeHead } from "@/models/FeeHead";
import { FeeLedger } from "@/models/FeeLedger";
import "@/models/Student";
import RevokeButton from "./revoke-button";
import { revokeConcessionAction } from "./actions";
import styles from "../fees.module.css";

export const metadata = { title: "Concessions" };

export default async function ConcessionsPage() {
  await requireSession(["ADMIN"]);
  await connectDB();

  const [list, heads] = await Promise.all([
    Concession.find().sort({ createdAt: -1 }).limit(200).populate("student", "name admissionNo").lean(),
    FeeHead.find().select("name").lean(),
  ]);
  const headName = new Map(heads.map((h) => [String(h._id), h.name]));

  // Net discount actually given per concession (applied entries minus reversals)
  const given = new Map(
    (await FeeLedger.aggregate([
      { $match: { concession: { $in: list.map((c) => c._id) }, type: { $in: ["CONCESSION", "CONCESSION_REVERSAL"] } } },
      { $group: { _id: "$concession", total: { $sum: "$amount" } } },
    ])).map((r) => [String(r._id), -r.total])
  );

  return (
    <main className={styles.wrap}>
      <header className={styles.header}>
        <div>
          <Link href="/dashboard/fees" className={styles.link}>Fees</Link>
          <h1>Concessions</h1>
        </div>
        <Link href="/dashboard/fees/concessions/new" className={styles.primary}>Add concession</Link>
      </header>
      <p className={styles.note}>Concessions can&apos;t be edited. To change one, revoke it and add a new one. Both are kept in the student&apos;s ledger.</p>

      {list.length === 0 ? (
        <p className={styles.empty}>No concessions yet.</p>
      ) : (
        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <thead>
              <tr><th>Student</th><th>Year</th><th>Concession</th><th>Applies to</th><th className={styles.num}>Given so far</th><th>Status</th><th><span className={styles.sr}>Actions</span></th></tr>
            </thead>
            <tbody>
              {list.map((c) => {
                const id = String(c._id);
                const value = c.type === "PERCENT" ? `${c.value / 100}%` : `${formatINR(c.value)} per instalment`;
                return (
                  <tr key={id}>
                    <td>{c.student?.name ?? "-"}<br /><span className={styles.note}>{c.student?.admissionNo}</span></td>
                    <td>{c.academicYear}</td>
                    <td><strong>{c.name}</strong><br /><span className={styles.note}>{value}</span></td>
                    <td>{c.heads.length ? c.heads.map((h) => headName.get(String(h)) ?? "Removed head").join(", ") : "All fee heads"}</td>
                    <td className={styles.num}>{formatINR(given.get(id) ?? 0)}</td>
                    <td><span className={`${styles.chip} ${c.isActive ? styles.on : styles.off}`}>{c.isActive ? "Active" : "Revoked"}</span></td>
                    <td>{c.isActive && <RevokeButton action={revokeConcessionAction.bind(null, id)} label={c.name} />}</td>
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
