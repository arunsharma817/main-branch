import { isValidObjectId } from "mongoose";
import { notFound } from "next/navigation";
import { connectDB } from "@/lib/db";
import { requireSession } from "@/lib/session";
import { Class } from "@/models/Class";
import { Parent, RELATIONS } from "@/models/Parent";
import { BLOOD_GROUPS, GENDERS, Student } from "@/models/Student";
import { updateStudent } from "../../actions";
import StudentForm from "../../student-form";
import styles from "../../students.module.css";

export const metadata = { title: "Edit student" };

const day = (d) => new Date(d).toISOString().slice(0, 10);

export default async function EditStudentPage({ params }) {
  await requireSession(["ADMIN"]);
  const { id } = await params;
  if (!isValidObjectId(id)) notFound();

  await connectDB();
  const s = await Student.findById(id).lean();
  if (!s) notFound();

  const [classDocs, parentDocs] = await Promise.all([
    Class.find().collation({ locale: "en", numericOrdering: true }).sort({ academicYear: -1, name: 1, section: 1 }).lean(),
    // Active parents, plus any already linked (even if now inactive) so they stay visible
    Parent.find({ $or: [{ isActive: true }, { _id: { $in: s.parents } }] }).sort({ name: 1 }).lean(),
  ]);

  const classes = classDocs.map((c) => ({ id: String(c._id), label: `${c.name}-${c.section} (${c.academicYear})` }));
  const parents = parentDocs.map((p) => ({ id: String(p._id), name: p.name, phone: p.phone, relation: RELATIONS[p.relation] }));

  return (
    <main className={styles.wrap}>
      <h1>Edit {s.name}</h1>
      <StudentForm
        action={updateStudent.bind(null, id)}
        classes={classes}
        parents={parents}
        genders={GENDERS}
        bloodGroups={BLOOD_GROUPS}
        hasLogin={Boolean(s.user)}
        submitLabel="Save changes"
        defaults={{
          admissionNo: s.admissionNo,
          name: s.name,
          gender: s.gender,
          dateOfBirth: day(s.dateOfBirth),
          admissionDate: day(s.admissionDate),
          classId: String(s.currentClass),
          rollNo: s.rollNo ?? "",
          bloodGroup: s.bloodGroup ?? "",
          email: s.email ?? "",
          address: s.address ?? "",
          isActive: s.isActive,
          parentIds: s.parents.map(String),
        }}
      />
    </main>
  );
}
