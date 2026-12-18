import { connectDB } from "@/lib/db";
import { requireSession } from "@/lib/session";
import { Class } from "@/models/Class";
import { FeeStructure } from "@/models/FeeStructure";
import GenerateForm from "./generate-form";
import styles from "../fees.module.css";

export const metadata = { title: "Generate fees" };

export default async function GeneratePage() {
  await requireSession(["ADMIN"]);
  await connectDB();
  const structured = new Set((await FeeStructure.find().select("classId").lean()).map((s) => String(s.classId)));
  const classes = (await Class.find().collation({ locale: "en", numericOrdering: true }).sort({ academicYear: -1, name: 1, section: 1 }).lean())
    .filter((c) => structured.has(String(c._id)))
    .map((c) => ({ id: String(c._id), label: `${c.name}-${c.section} (${c.academicYear})` }));

  return (
    <main className={styles.wrap}>
      <h1>Generate fees</h1>
      <div className={styles.report}>
        <p>This creates each active student&apos;s fee charges from their class&apos;s fee structure and the fee calendar.</p>
        <ul>
          <li>Safe to run again: only missing charges are added. Existing charges are never changed.</li>
          <li>Run it again after new students join, and their charges are added.</li>
          <li>Instalments due before the month a student was admitted are skipped. One-time fees are always charged.</li>
          <li>Any concession the student already has is applied to the new charges automatically.</li>
        </ul>
      </div>
      {classes.length === 0 ? <p className={styles.empty}>Add a fee structure for a class first.</p> : <GenerateForm classes={classes} />}
    </main>
  );
}
