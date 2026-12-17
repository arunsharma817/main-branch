import { isValidObjectId } from "mongoose";
import { notFound } from "next/navigation";
import { connectDB } from "@/lib/db";
import { requireSession } from "@/lib/session";
import { Parent, RELATIONS } from "@/models/Parent";
import { updateParent } from "../../actions";
import ParentForm from "../../parent-form";
import styles from "../../parents.module.css";

export const metadata = { title: "Edit parent" };

export default async function EditParentPage({ params }) {
  await requireSession(["ADMIN"]);
  const { id } = await params;
  if (!isValidObjectId(id)) notFound();

  await connectDB();
  const p = await Parent.findById(id).lean();
  if (!p) notFound();

  return (
    <main className={styles.wrap}>
      <h1>Edit {p.name}</h1>
      <ParentForm
        action={updateParent.bind(null, id)}
        relations={RELATIONS}
        hasLogin={Boolean(p.user)}
        submitLabel="Save changes"
        defaults={{
          name: p.name,
          relation: p.relation,
          phone: p.phone,
          email: p.email ?? "",
          occupation: p.occupation ?? "",
          address: p.address ?? "",
          isActive: p.isActive,
        }}
      />
    </main>
  );
}
