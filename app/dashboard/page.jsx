import { isoToDate, todayISO } from "@/lib/attendance-rules";
import { requireSession } from "@/lib/session";
import AdminView from "./admin-view";
import ParentView from "./parent-view";
import StudentView from "./student-view";
import TeacherView from "./teacher-view";
import styles from "./dashboard.module.css";

export const metadata = { title: "Dashboard" };

export default async function Dashboard() {
  const session = await requireSession();
  const dateText = isoToDate(todayISO()).toLocaleDateString("en-IN", { timeZone: "UTC", weekday: "long", day: "numeric", month: "long", year: "numeric" });

  return (
    <main className={styles.wrap}>
      <header className={styles.header}>
        <h1>Welcome, {session.name}</h1>
        <p className={styles.quiet}>{dateText}</p>
      </header>
      {session.role === "ADMIN" && <AdminView />}
      {session.role === "TEACHER" && <TeacherView />}
      {session.role === "PARENT" && <ParentView />}
      {session.role === "STUDENT" && <StudentView />}
    </main>
  );
}
