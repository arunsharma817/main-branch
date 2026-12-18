import Link from "next/link";
import { isValidObjectId } from "mongoose";
import { connectDB } from "@/lib/db";
import { requireSession } from "@/lib/session";
import { FeeHead } from "@/models/FeeHead";
import DeleteButton from "../delete-button";
import { createHead, deleteHead, updateHead } from "./actions";
import HeadForm from "./head-form";
import styles from "../fees.module.css";

export const metadata = { title: "Fee heads" };

export default async function HeadsPage({ searchParams }) {
  await requireSession(["ADMIN"]);
  const { edit } = await searchParams;
  await connectDB();

  const heads = await FeeHead.find().collation({ locale: "en", strength: 2 }).sort({ name: 1 }).lean();
  const editing = isValidObjectId(edit) ? heads.find((h) => String(h._id) === edit) : null;

  return (
    <main className={styles.wrap}>
      <Link href="/dashboard/fees" className={styles.link}>Fees</Link>
      <h1>Fee heads</h1>
      <p className={styles.note}>A fee head is a kind of fee, like Tuition, Transport or Exam fee. Amounts are set per class in Fee structures.</p>

      {heads.length === 0 ? (
        <p className={styles.empty}>No fee heads yet. Add your first one below.</p>
      ) : (
        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <thead><tr><th>Fee head</th><th>Description</th><th>Status</th><th><span className={styles.sr}>Actions</span></th></tr></thead>
            <tbody>
              {heads.map((h) => {
                const id = String(h._id);
                return (
                  <tr key={id}>
                    <td><strong>{h.name}</strong></td>
                    <td>{h.description || "-"}</td>
                    <td><span className={`${styles.chip} ${h.isActive ? styles.on : styles.off}`}>{h.isActive ? "Active" : "Inactive"}</span></td>
                    <td className={styles.rowActions}>
                      <Link href={`/dashboard/fees/heads?edit=${id}`} className={styles.link}>Edit</Link>
                      <DeleteButton action={deleteHead.bind(null, id)} label={h.name} />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <h2>{editing ? `Edit ${editing.name}` : "Add fee head"}</h2>
      <HeadForm
        key={editing ? String(editing._id) : "new"}
        action={editing ? updateHead.bind(null, String(editing._id)) : createHead}
        editing={Boolean(editing)}
        submitLabel={editing ? "Save changes" : "Add fee head"}
        defaults={editing ? { name: editing.name, description: editing.description ?? "", isActive: editing.isActive } : { name: "", description: "", isActive: true }}
      />
    </main>
  );
}
