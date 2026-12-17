import Link from "next/link";
import { connectDB } from "@/lib/db";
import { requireSession } from "@/lib/session";
import { CATEGORIES, Designation } from "@/models/Designation";
import { deleteDesignation } from "./actions";
import DeleteButton from "./delete-button";
import styles from "./designations.module.css";

export const metadata = { title: "Staff designations" };

export default async function DesignationsPage() {
  await requireSession(["ADMIN"]);
  await connectDB();

  const designations = await Designation.find()
    .collation({ locale: "en", strength: 2 })
    .sort({ category: 1, name: 1 })
    .lean();

  return (
    <main className={styles.wrap}>
      <header className={styles.header}>
        <div>
          <Link href="/dashboard" className={styles.link}>Dashboard</Link>
          <h1>Staff designations</h1>
        </div>
        <Link href="/dashboard/designations/new" className={styles.primary}>Add designation</Link>
      </header>

      {designations.length === 0 ? (
        <p className={styles.empty}>No designations yet. Add the job titles your school uses, like Teacher or Accountant.</p>
      ) : (
        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>Designation</th>
                <th>Category</th>
                <th>Description</th>
                <th>Status</th>
                <th><span className={styles.sr}>Actions</span></th>
              </tr>
            </thead>
            <tbody>
              {designations.map((d) => {
                const id = String(d._id);
                return (
                  <tr key={id}>
                    <td><strong>{d.name}</strong></td>
                    <td>{CATEGORIES[d.category]}</td>
                    <td>{d.description || "-"}</td>
                    <td>
                      <span className={d.isActive ? styles.on : styles.off}>
                        {d.isActive ? "Active" : "Inactive"}
                      </span>
                    </td>
                    <td className={styles.rowActions}>
                      <Link href={`/dashboard/designations/${id}/edit`} className={styles.link}>Edit</Link>
                      <DeleteButton action={deleteDesignation.bind(null, id)} label={d.name} />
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
