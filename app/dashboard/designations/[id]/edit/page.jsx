import { isValidObjectId } from "mongoose";
import { notFound } from "next/navigation";
import { connectDB } from "@/lib/db";
import { requireSession } from "@/lib/session";
import { CATEGORIES, Designation } from "@/models/Designation";
import { updateDesignation } from "../../actions";
import DesignationForm from "../../designation-form";
import styles from "../../designations.module.css";

export const metadata = { title: "Edit designation" };

export default async function EditDesignationPage({ params }) {
  await requireSession(["ADMIN"]);
  const { id } = await params;
  if (!isValidObjectId(id)) notFound();

  await connectDB();
  const d = await Designation.findById(id).lean();
  if (!d) notFound();

  return (
    <main className={styles.wrap}>
      <h1>Edit {d.name}</h1>
      <DesignationForm
        action={updateDesignation.bind(null, id)}
        categories={CATEGORIES}
        submitLabel="Save changes"
        defaults={{ name: d.name, category: d.category, description: d.description ?? "", isActive: d.isActive }}
      />
    </main>
  );
}
