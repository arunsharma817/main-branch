import { connectDB } from "@/lib/db";
import { requireSession } from "@/lib/session";
import { Class } from "@/models/Class";
import { FeeHead } from "@/models/FeeHead";
import { Student } from "@/models/Student";
import { createConcession } from "../actions";
import ConcessionForm from "../concession-form";
import styles from "../../fees.module.css";

export const metadata = { title: "Add concession" };

export default async function NewConcessionPage() {
  await requireSession(["ADMIN"]);
  await connectDB();
  const [students, classes, heads] = await Promise.all([
    Student.find({ isActive: true }).select("name admissionNo currentClass").sort({ name: 1 }).lean(),
    Class.find().select("name section").lean(),
    FeeHead.find({ isActive: true }).collation({ locale: "en", strength: 2 }).sort({ name: 1 }).lean(),
  ]);
  const cls = new Map(classes.map((c) => [String(c._id), `${c.name}-${c.section}`]));

  return (
    <main className={styles.wrap}>
      <h1>Add concession</h1>
      <ConcessionForm
        action={createConcession}
        students={students.map((s) => ({ id: String(s._id), name: s.name, admissionNo: s.admissionNo, className: cls.get(String(s.currentClass)) ?? "-" }))}
        heads={heads.map((h) => ({ id: String(h._id), name: h.name }))}
      />
    </main>
  );
}
