import { requireSession } from "@/lib/session";
import { createCalendar } from "../actions";
import CalendarForm from "../calendar-form";
import styles from "../../fees.module.css";

export const metadata = { title: "Add fee calendar" };

export default async function NewCalendarPage() {
  await requireSession(["ADMIN"]);
  const y = new Date().getMonth() >= 3 ? new Date().getFullYear() : new Date().getFullYear() - 1;
  return (
    <main className={styles.wrap}>
      <h1>Add fee calendar</h1>
      <CalendarForm
        action={createCalendar}
        submitLabel="Add calendar"
        defaults={{ academicYear: `${y}-${String((y + 1) % 100).padStart(2, "0")}`, startMonth: 4, monthlyDueDay: 10, oneTimeDueDate: "", terms: [] }}
      />
    </main>
  );
}
