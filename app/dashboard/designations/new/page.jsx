import { requireSession } from "@/lib/session";
import { CATEGORIES } from "@/models/Designation";
import { createDesignation } from "../actions";
import DesignationForm from "../designation-form";
import styles from "../designations.module.css";

export const metadata = { title: "Add designation" };

export default async function NewDesignationPage() {
  await requireSession(["ADMIN"]);
  return (
    <main className={styles.wrap}>
      <h1>Add designation</h1>
      <DesignationForm
        action={createDesignation}
        categories={CATEGORIES}
        submitLabel="Add designation"
        defaults={{ name: "", category: "", description: "", isActive: true }}
      />
    </main>
  );
}
