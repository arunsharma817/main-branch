import Link from "next/link";
import { connectDB } from "@/lib/db";
import { requireSession } from "@/lib/session";
import { Parent, RELATIONS } from "@/models/Parent";
import { Student } from "@/models/Student";
import { deleteParent } from "./actions";
import DeleteButton from "./delete-button";
import styles from "./parents.module.css";

export const metadata = { title: "Parents" };

const LIMIT = 200;

export default async function ParentsPage({ searchParams }) {
  await requireSession(["ADMIN"]);
  const { q = "" } = await searchParams;
  await connectDB();

  const term = String(q).trim();
  const filter = {};
  if (term) {
    const rx = new RegExp(term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
    filter.$or = [{ name: rx }, { phone: rx }];
  }

  const parents = await Parent.find(filter)
    .collation({ locale: "en", strength: 2 })
    .sort({ name: 1 })
    .limit(LIMIT)
    .lean();

  const kids = new Map(
    (await Student.aggregate([{ $unwind: "$parents" }, { $group: { _id: "$parents", n: { $sum: 1 } } }])).map((r) => [
      String(r._id),
      r.n,
    ])
  );

  return (
    <main className={styles.wrap}>
      <header className={styles.header}>
        <div>
          <Link href="/dashboard" className={styles.link}>Dashboard</Link>
          <h1>Parents</h1>
        </div>
        <Link href="/dashboard/parents/new" className={styles.primary}>Add parent</Link>
      </header>

      <form method="get" className={styles.search} role="search">
        <label htmlFor="q" className={styles.sr}>Search parents</label>
        <input id="q" name="q" defaultValue={term} placeholder="Search by name or phone" />
        <button type="submit" className={styles.primary}>Search</button>
        {term && <Link href="/dashboard/parents" className={styles.link}>Clear</Link>}
      </form>

      {parents.length === 0 ? (
        <p className={styles.empty}>
          {term ? `No parents match "${term}".` : "No parents yet. Add a parent, then link their children once students are added."}
        </p>
      ) : (
        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>Name</th>
                <th>Relation</th>
                <th>Phone</th>
                <th>Email</th>
                <th>Children</th>
                <th>Login</th>
                <th>Status</th>
                <th><span className={styles.sr}>Actions</span></th>
              </tr>
            </thead>
            <tbody>
              {parents.map((p) => {
                const id = String(p._id);
                const hasLogin = Boolean(p.user);
                return (
                  <tr key={id}>
                    <td><strong>{p.name}</strong></td>
                    <td>{RELATIONS[p.relation]}</td>
                    <td>{p.phone}</td>
                    <td>{p.email || "-"}</td>
                    <td>{kids.get(id) ?? 0}</td>
                    <td>{hasLogin ? "Yes" : "No"}</td>
                    <td>
                      <span className={p.isActive ? styles.on : styles.off}>{p.isActive ? "Active" : "Inactive"}</span>
                    </td>
                    <td className={styles.rowActions}>
                      <Link href={`/dashboard/parents/${id}/edit`} className={styles.link}>Edit</Link>
                      <DeleteButton action={deleteParent.bind(null, id)} label={p.name} hasLogin={hasLogin} />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      {parents.length === LIMIT && <p className={styles.note}>Showing the first {LIMIT}. Use search to narrow the list.</p>}
    </main>
  );
}
