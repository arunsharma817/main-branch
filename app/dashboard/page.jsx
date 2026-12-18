import Link from "next/link";
import { requireSession } from "@/lib/session";
import { logout } from "../login/actions";

export default async function Dashboard() {
  const session = await requireSession();
  return (
    <main style={{ padding: "2rem", maxWidth: 640 }}>
      <h1>Welcome, {session.name}</h1>
      <p>Signed in as {session.role.toLowerCase()}.</p>

      {session.role === "ADMIN" && (
        <nav style={{ margin: "1.5rem 0", display: "flex", flexDirection: "column", gap: ".5rem" }}>
          <Link href="/dashboard/classes">Manage classes</Link>
          <Link href="/dashboard/designations">Manage staff designations</Link>
          <Link href="/dashboard/parents">Manage parents</Link>
          <Link href="/dashboard/students">Manage students</Link>
          <Link href="/dashboard/attendance">Attendance</Link>
          <Link href="/dashboard/fees">Fees</Link>
        </nav>
      )}

      {session.role === "TEACHER" && (
        <nav style={{ margin: "1.5rem 0" }}>
          <Link href="/dashboard/attendance">Take attendance</Link>
        </nav>
      )}

      {session.role === "PARENT" && (
        <nav style={{ margin: "1.5rem 0" }}>
          <Link href="/dashboard/children">My children</Link>
        </nav>
      )}

      <form action={logout}>
        <button type="submit">Sign out</button>
      </form>
    </main>
  );
}
