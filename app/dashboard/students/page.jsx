import Link from "next/link";
import { isValidObjectId } from "mongoose";
import { connectDB } from "@/lib/db";
import { requireSession } from "@/lib/session";
import { Class } from "@/models/Class";
import "@/models/Parent"; // registers the Parent model for populate()
import { Student } from "@/models/Student";
import { deleteStudent } from "./actions";
import DeleteButton from "./delete-button";
import styles from "./students.module.css";

export const metadata = { title: "Students" };

const LIMIT = 200;

export default async function StudentsPage({ searchParams }) {
  await requireSession(["ADMIN"]);
  const { q = "", classId = "" } = await searchParams;
  await connectDB();

  const term = String(q).trim();
  const classFilter = isValidObjectId(classId) ? classId : "";
  const filter = {};
  if (term) {
    const rx = new RegExp(term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
    filter.$or = [{ name: rx }, { admissionNo: rx }];
  }
  if (classFilter) filter.currentClass = classFilter;

  const [students, classes] = await Promise.all([
    Student.find(filter)
      .collation({ locale: "en", strength: 2 })
      .sort({ name: 1 })
      .limit(LIMIT)
      .populate("currentClass", "name section academicYear")
      .populate("parents", "name")
      .lean(),
    Class.find().collation({ locale: "en", numericOrdering: true }).sort({ academicYear: -1, name: 1, section: 1 }).lean(),
  ]);

  const filtered = Boolean(term || classFilter);

  return (
    <main className={styles.wrap}>
      <header className={styles.header}>
        <div>
          <Link href="/dashboard" className={styles.link}>Dashboard</Link>
          <h1>Students</h1>
        </div>
        <div className={styles.headerActions}>
          <Link href="/dashboard/students/import" className={styles.link}>Import CSV</Link>
          <Link href="/dashboard/students/new" className={styles.primary}>Add student</Link>
        </div>
      </header>

      <form method="get" className={styles.search} role="search">
        <label htmlFor="q" className={styles.sr}>Search students</label>
        <input id="q" name="q" defaultValue={term} placeholder="Search by name or admission number" />
        <label htmlFor="classId" className={styles.sr}>Filter by class</label>
        <select id="classId" name="classId" defaultValue={classFilter}>
          <option value="">All classes</option>
          {classes.map((c) => (
            <option key={String(c._id)} value={String(c._id)}>
              {c.name}-{c.section} ({c.academicYear})
            </option>
          ))}
        </select>
        <button type="submit" className={styles.primary}>Search</button>
        {filtered && <Link href="/dashboard/students" className={styles.link}>Clear</Link>}
      </form>

      {students.length === 0 ? (
        <p className={styles.empty}>
          {filtered ? "No students match your search." : "No students yet. Add a class and a parent first, then add the student."}
        </p>
      ) : (
        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>Admission no.</th>
                <th>Name</th>
                <th>Class</th>
                <th>Parents</th>
                <th>Login</th>
                <th>Status</th>
                <th><span className={styles.sr}>Actions</span></th>
              </tr>
            </thead>
            <tbody>
              {students.map((s) => {
                const id = String(s._id);
                const hasLogin = Boolean(s.user);
                return (
                  <tr key={id}>
                    <td>{s.admissionNo}</td>
                    <td><strong>{s.name}</strong></td>
                    <td>{s.currentClass ? `${s.currentClass.name}-${s.currentClass.section}` : "-"}</td>
                    <td>{s.parents.length ? s.parents.map((p) => p.name).join(", ") : "-"}</td>
                    <td>{hasLogin ? "Yes" : "No"}</td>
                    <td>
                      <span className={s.isActive ? styles.on : styles.off}>{s.isActive ? "Active" : "Inactive"}</span>
                    </td>
                    <td className={styles.rowActions}>
                      <Link href={`/dashboard/students/${id}/edit`} className={styles.link}>Edit</Link>
                      <DeleteButton action={deleteStudent.bind(null, id)} label={s.name} hasLogin={hasLogin} />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      {students.length === LIMIT && <p className={styles.note}>Showing the first {LIMIT}. Use search or the class filter to narrow the list.</p>}
    </main>
  );
}
