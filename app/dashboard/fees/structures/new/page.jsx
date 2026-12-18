import { connectDB } from "@/lib/db";
import { requireSession } from "@/lib/session";
import { Class } from "@/models/Class";
import { FeeCalendar } from "@/models/FeeCalendar";
import { FeeHead } from "@/models/FeeHead";
import { FeeStructure } from "@/models/FeeStructure";
import { createStructure } from "../actions";
import StructureForm from "../structure-form";
import styles from "../../fees.module.css";

export const metadata = { title: "Add fee structure" };

export default async function NewStructurePage() {
  await requireSession(["ADMIN"]);
  await connectDB();
  const [classes, used, heads, calendars] = await Promise.all([
    Class.find().collation({ locale: "en", numericOrdering: true }).sort({ academicYear: -1, name: 1, section: 1 }).lean(),
    FeeStructure.find().select("classId").lean(),
    FeeHead.find({ isActive: true }).collation({ locale: "en", strength: 2 }).sort({ name: 1 }).lean(),
    FeeCalendar.find().lean(),
  ]);
  const usedIds = new Set(used.map((u) => String(u.classId)));
  const free = classes.filter((c) => !usedIds.has(String(c._id))).map((c) => ({ id: String(c._id), label: `${c.name}-${c.section} (${c.academicYear})`, academicYear: c.academicYear }));

  return (
    <main className={styles.wrap}>
      <h1>Add fee structure</h1>
      {heads.length === 0 ? (
        <p className={styles.empty}>Add at least one fee head first.</p>
      ) : free.length === 0 ? (
        <p className={styles.empty}>Every class already has a fee structure. Edit one from the list.</p>
      ) : (
        <StructureForm
          action={createStructure}
          heads={heads.map((h) => ({ id: String(h._id), name: h.name }))}
          classes={free}
          termCounts={Object.fromEntries(calendars.map((c) => [c.academicYear, c.terms.length]))}
          submitLabel="Add structure"
          defaults={{ classId: "", lines: [] }}
        />
      )}
    </main>
  );
}
