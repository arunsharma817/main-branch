import { connectDB } from "@/lib/db";
import { requireSession } from "@/lib/session";
import "@/models/Class"; // registers the Class model for populate()
import { Parent } from "@/models/Parent";
import { Student } from "@/models/Student";
import Link from "next/link";
import PushToggle from "./push-toggle";
import styles from "./children.module.css";

export const metadata = { title: "My children" };

export default async function ChildrenPage() {
  const session = await requireSession(["PARENT"]);
  await connectDB();

  // One parent login sees every child linked to that parent, siblings included
  const parent = await Parent.findOne({ user: session.userId }).lean();
  const children = parent
    ? await Student.find({ parents: parent._id, isActive: true })
        .sort({ name: 1 })
        .populate("currentClass", "name section academicYear")
        .lean()
    : [];

  return (
    <main className={styles.wrap}>
      <Link href="/dashboard" className={styles.link}>Dashboard</Link>
      <h1>My children</h1>

      {process.env.VAPID_PUBLIC_KEY && <PushToggle publicKey={process.env.VAPID_PUBLIC_KEY} />}

      {children.length === 0 ? (
        <p className={styles.empty}>No children are linked to your account yet. Please contact the school office.</p>
      ) : (
        <ul className={styles.list}>
          {children.map((c) => (
            <li key={String(c._id)} className={styles.card}>
              <h2>{c.name}</h2>
              <dl>
                <div><dt>Class</dt><dd>{c.currentClass ? `${c.currentClass.name}-${c.currentClass.section}` : "-"}</dd></div>
                <div><dt>Admission no.</dt><dd>{c.admissionNo}</dd></div>
                {c.rollNo && <div><dt>Roll no.</dt><dd>{c.rollNo}</dd></div>}
                <div><dt>Academic year</dt><dd>{c.currentClass?.academicYear ?? "-"}</dd></div>
              </dl>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
