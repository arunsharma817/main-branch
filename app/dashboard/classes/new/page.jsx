import { connectDB } from "@/lib/db";
import { requireSession } from "@/lib/session";
import { User } from "@/models/User";
import { createClass } from "../actions";
import ClassForm from "../class-form";
import styles from "../classes.module.css";

export const metadata = { title: "Add class" };

// Indian academic year starts in April
function currentAcademicYear() {
  const d = new Date();
  const start = d.getMonth() >= 3 ? d.getFullYear() : d.getFullYear() - 1;
  return `${start}-${String((start + 1) % 100).padStart(2, "0")}`;
}

export default async function NewClassPage() {
  await requireSession(["ADMIN"]);
  await connectDB();
  const teachers = (await User.find({ role: "TEACHER", isActive: true }).sort({ name: 1 }).lean()).map(
    (t) => ({ id: String(t._id), name: t.name })
  );

  return (
    <main className={styles.wrap}>
      <h1>Add class</h1>
      <ClassForm
        action={createClass}
        teachers={teachers}
        submitLabel="Add class"
        defaults={{ name: "", section: "", academicYear: currentAcademicYear(), classTeacher: "", room: "", capacity: 40 }}
      />
    </main>
  );
}
