import Link from "next/link";
import { MONTH_NAMES } from "@/lib/fee-calendar";
import { connectDB } from "@/lib/db";
import { formatDate } from "@/lib/attendance-rules";
import { requireSession } from "@/lib/session";
import { FeeCalendar } from "@/models/FeeCalendar";
import DeleteButton from "../delete-button";
import { deleteCalendar } from "./actions";
import styles from "../fees.module.css";

export const metadata = { title: "Fee calendar" };
const iso = (d) => new Date(d).toISOString().slice(0, 10);

export default async function CalendarPage() {
  await requireSession(["ADMIN"]);
  await connectDB();
  const calendars = await FeeCalendar.find().sort({ academicYear: -1 }).lean();

  return (
    <main className={styles.wrap}>
      <header className={styles.header}>
        <div>
          <Link href="/dashboard/fees" className={styles.link}>Fees</Link>
          <h1>Fee calendar</h1>
        </div>
        <Link href="/dashboard/fees/calendar/new" className={styles.primary}>Add academic year</Link>
      </header>
      <p className={styles.note}>Sets when fees fall due: the monthly due day, the term dates, and the one-time due date.</p>

      {calendars.length === 0 ? (
        <p className={styles.empty}>No calendar yet. Add one for each academic year before generating fees.</p>
      ) : (
        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <thead><tr><th>Year</th><th>Monthly fees</th><th>Terms</th><th>One-time due</th><th><span className={styles.sr}>Actions</span></th></tr></thead>
            <tbody>
              {calendars.map((c) => {
                const id = String(c._id);
                return (
                  <tr key={id}>
                    <td><strong>{c.academicYear}</strong></td>
                    <td>From {MONTH_NAMES[c.startMonth - 1]}, due on day {c.monthlyDueDay}</td>
                    <td>{c.terms.length ? c.terms.map((t) => `${t.name} (${formatDate(iso(t.dueDate))})`).join(", ") : "-"}</td>
                    <td>{c.oneTimeDueDate ? formatDate(iso(c.oneTimeDueDate)) : "-"}</td>
                    <td className={styles.rowActions}>
                      <Link href={`/dashboard/fees/calendar/${id}`} className={styles.link}>Edit</Link>
                      <DeleteButton action={deleteCalendar.bind(null, id)} label={`the ${c.academicYear} calendar`} />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </main>
  );
}
