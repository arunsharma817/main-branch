import { isValidObjectId } from "mongoose";
import { notFound } from "next/navigation";
import { connectDB } from "@/lib/db";
import { paiseToInput } from "@/lib/money";
import { requireSession } from "@/lib/session";
import { Class } from "@/models/Class";
import { FeeCalendar } from "@/models/FeeCalendar";
import { FeeHead } from "@/models/FeeHead";
import { FeeStructure } from "@/models/FeeStructure";
import { updateStructure } from "../actions";
import StructureForm from "../structure-form";
import styles from "../../fees.module.css";

export const metadata = { title: "Edit fee structure" };

export default async function EditStructurePage({ params }) {
  await requireSession(["ADMIN"]);
  const { id } = await params;
  if (!isValidObjectId(id)) notFound();
  await connectDB();

  const s = await FeeStructure.findById(id).lean();
  if (!s) notFound();
  const [cls, heads, calendars] = await Promise.all([
    Class.findById(s.classId).lean(),
    // Active heads, plus any already in this structure
    FeeHead.find({ $or: [{ isActive: true }, { _id: { $in: s.lines.map((l) => l.head) } }] }).collation({ locale: "en", strength: 2 }).sort({ name: 1 }).lean(),
    FeeCalendar.find().lean(),
  ]);
  if (!cls) notFound();

  return (
    <main className={styles.wrap}>
      <h1>Edit fee structure</h1>
      <StructureForm
        action={updateStructure.bind(null, id)}
        heads={heads.map((h) => ({ id: String(h._id), name: h.name }))}
        classes={null}
        fixedClassLabel={`Class ${cls.name}-${cls.section} (${cls.academicYear})`}
        fixedYear={cls.academicYear}
        termCounts={Object.fromEntries(calendars.map((c) => [c.academicYear, c.terms.length]))}
        submitLabel="Save changes"
        defaults={{ classId: String(cls._id), lines: s.lines.map((l) => ({ headId: String(l.head), amount: paiseToInput(l.amount), frequency: l.frequency })) }}
      />
    </main>
  );
}
