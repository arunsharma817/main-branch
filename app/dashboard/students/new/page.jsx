import { connectDB } from "@/lib/db";
import { requireSession } from "@/lib/session";
import { Class } from "@/models/Class";
import { Parent, RELATIONS } from "@/models/Parent";
import { BLOOD_GROUPS, GENDERS } from "@/models/Student";
import { createStudent } from "../actions";
import StudentForm from "../student-form";
import styles from "../students.module.css";

export const metadata = { title: "Add student" };

export default async function NewStudentPage() {
  await requireSession(["ADMIN"]);
  await connectDB();

  const [classDocs, parentDocs] = await Promise.all([
    Class.find().collation({ locale: "en", numericOrdering: true }).sort({ academicYear: -1, name: 1, section: 1 }).lean(),
    Parent.find({ isActive: true }).sort({ name: 1 }).lean(),
  ]);

  const classes = classDocs.map((c) => ({ id: String(c._id), label: `${c.name}-${c.section} (${c.academicYear})` }));
  const parents = parentDocs.map((p) => ({ id: String(p._id), name: p.name, phone: p.phone, relation: RELATIONS[p.relation] }));

  return (
    <main className={styles.wrap}>
      <h1>Add student</h1>
      {classes.length === 0 ? (
        <p className={styles.empty}>Add a class first. Every student belongs to a class.</p>
      ) : (
        <StudentForm
          action={createStudent}
          classes={classes}
          parents={parents}
          genders={GENDERS}
          bloodGroups={BLOOD_GROUPS}
          hasLogin={false}
          submitLabel="Add student"
          defaults={{
            admissionNo: "", name: "", gender: "", dateOfBirth: "", classId: "", rollNo: "", bloodGroup: "",
            email: "", address: "", isActive: true, parentIds: [],
            admissionDate: new Date().toISOString().slice(0, 10),
          }}
        />
      )}
    </main>
  );
}
