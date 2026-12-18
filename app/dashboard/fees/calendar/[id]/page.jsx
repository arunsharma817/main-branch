import { isValidObjectId } from "mongoose";
import { notFound } from "next/navigation";
import { connectDB } from "@/lib/db";
import { requireSession } from "@/lib/session";
import { FeeCalendar } from "@/models/FeeCalendar";
import { updateCalendar } from "../actions";
import CalendarForm from "../calendar-form";
import styles from "../../fees.module.css";

export const metadata = { title: "Edit fee calendar" };
const iso = (d) => new Date(d).toISOString().slice(0, 10);

export default async function EditCalendarPage({ params }) {
  await requireSession(["ADMIN"]);
  const { id } = await params;
  if (!isValidObjectId(id)) notFound();
  await connectDB();
  const c = await FeeCalendar.findById(id).lean();
  if (!c) notFound();

  return (
    <main className={styles.wrap}>
      <h1>Edit calendar {c.academicYear}</h1>
      <CalendarForm
        action={updateCalendar.bind(null, id)}
        editing
        submitLabel="Save changes"
        defaults={{
          academicYear: c.academicYear, startMonth: c.startMonth, monthlyDueDay: c.monthlyDueDay,
          oneTimeDueDate: c.oneTimeDueDate ? iso(c.oneTimeDueDate) : "",
          terms: c.terms.map((t) => ({ name: t.name, due: iso(t.dueDate) })),
        }}
      />
    </main>
  );
}
