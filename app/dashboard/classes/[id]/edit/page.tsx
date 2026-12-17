import { isValidObjectId } from "mongoose";
import { notFound } from "next/navigation";
import { connectDB } from "@/lib/db";
import { requireSession } from "@/lib/session";
import { Class } from "@/models/Class";
import { User } from "@/models/User";
import { updateClass } from "../../actions";
import ClassForm from "../../class-form";
import styles from "../../classes.module.css";

export const metadata = { title: "Edit class" };

export default async function EditClassPage({ params }: { params: Promise<{ id: string }> }) {
  await requireSession(["ADMIN"]);
  const { id } = await params;
  if (!isValidObjectId(id)) notFound();

  await connectDB();
  const [cls, teacherDocs] = await Promise.all([
    Class.findById(id).lean(),
    User.find({ role: "TEACHER", isActive: true }).sort({ name: 1 }).lean(),
  ]);
  if (!cls) notFound();

  const teachers = teacherDocs.map((t) => ({ id: String(t._id), name: t.name }));

  return (
    <main className={styles.wrap}>
      <h1>Edit class {cls.name}-{cls.section}</h1>
      <ClassForm
        action={updateClass.bind(null, id)}
        teachers={teachers}
        submitLabel="Save changes"
        defaults={{
          name: cls.name,
          section: cls.section,
          academicYear: cls.academicYear,
          classTeacher: cls.classTeacher ? String(cls.classTeacher) : "",
          room: cls.room ?? "",
          capacity: cls.capacity,
        }}
      />
    </main>
  );
}
