import Link from "next/link";
import { connectDB } from "@/lib/db";
import { requireSession } from "@/lib/session";
import { Class } from "@/models/Class";
import { Student } from "@/models/Student";
import "@/models/User"; // registers the User model for populate()
import { deleteClass } from "./actions";
import DeleteButton from "./delete-button";
import styles from "./classes.module.css";

export const metadata = { title: "Classes" };

export default async function ClassesPage() {
  await requireSession(["ADMIN"]);
  await connectDB();

  const classes = await Class.find()
    .collation({ locale: "en", numericOrdering: true })
    .sort({ academicYear: -1, name: 1, section: 1 })
    .populate("classTeacher", "name")
    .lean();

  const counts = new Map(
    (await Student.aggregate([{ $match: { isActive: true } }, { $group: { _id: "$currentClass", n: { $sum: 1 } } }])).map(
      (r) => [String(r._id), r.n]
    )
  );

  return (
    <main className={styles.wrap}>
      <header className={styles.header}>
        <div>
          <Link href="/dashboard" className={styles.link}>Dashboard</Link>
          <h1>Classes</h1>
        </div>
        <Link href="/dashboard/classes/new" className={styles.primary}>Add class</Link>
      </header>

      {classes.length === 0 ? (
        <p className={styles.empty}>No classes yet. Add your first class to start enrolling students.</p>
      ) : (
        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>Class</th>
                <th>Academic year</th>
                <th>Class teacher</th>
                <th>Room</th>
                <th>Students</th>
                <th><span className={styles.sr}>Actions</span></th>
              </tr>
            </thead>
            <tbody>
              {classes.map((c) => {
                const id = String(c._id);
                const label = `Class ${c.name}-${c.section}`;
                return (
                  <tr key={id}>
                    <td><strong>{c.name}-{c.section}</strong></td>
                    <td>{c.academicYear}</td>
                    <td>{c.classTeacher?.name ?? "Not assigned"}</td>
                    <td>{c.room || "-"}</td>
                    <td>{counts.get(id) ?? 0} of {c.capacity}</td>
                    <td className={styles.rowActions}>
                      <Link href={`/dashboard/classes/${id}/edit`} className={styles.link}>Edit</Link>
                      <DeleteButton action={deleteClass.bind(null, id)} label={label} />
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
