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
        <nav style={{ margin: "1.5rem 0" }}>
          <Link href="/dashboard/classes">Manage classes</Link>
        </nav>
      )}

      <form action={logout}>
        <button type="submit">Sign out</button>
      </form>
    </main>
  );
}
