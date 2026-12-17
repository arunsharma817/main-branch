import { requireSession } from "@/lib/session";
import ImportForm from "./import-form";
import styles from "../students.module.css";

export const metadata = { title: "Import students" };

export default async function ImportStudentsPage() {
  await requireSession(["ADMIN"]);
  return (
    <main className={styles.wrap}>
      <h1>Import students from CSV</h1>

      <div className={styles.help}>
        <p><strong>Required columns:</strong> admissionNo, name, gender, dateOfBirth, class (like 5-A), academicYear (like 2026-27).</p>
        <p>
          <strong>Optional columns:</strong> admissionDate, rollNo, bloodGroup, address, email, and up to two parents
          (parent1Name, parent1Relation, parent1Phone, parent2Name, parent2Relation, parent2Phone).
        </p>
        <ul>
          <li>Classes must already exist under Classes.</li>
          <li>Dates can be 2015-04-12 or 12/04/2015.</li>
          <li>Siblings with the same parent name and phone share one parent record. Existing parents are matched the same way, so nobody is added twice.</li>
          <li>If any row has a problem, nothing is saved. You see every problem first.</li>
          <li>Up to 1,000 students per file. In Excel, format the phone column as Text so numbers keep their digits.</li>
        </ul>
      </div>

      <ImportForm />
    </main>
  );
}
