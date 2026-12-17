import { requireSession } from "@/lib/session";
import { RELATIONS } from "@/models/Parent";
import { createParent } from "../actions";
import ParentForm from "../parent-form";
import styles from "../parents.module.css";

export const metadata = { title: "Add parent" };

export default async function NewParentPage() {
  await requireSession(["ADMIN"]);
  return (
    <main className={styles.wrap}>
      <h1>Add parent</h1>
      <ParentForm
        action={createParent}
        relations={RELATIONS}
        hasLogin={false}
        submitLabel="Add parent"
        defaults={{ name: "", relation: "", phone: "", email: "", occupation: "", address: "", isActive: true }}
      />
    </main>
  );
}
