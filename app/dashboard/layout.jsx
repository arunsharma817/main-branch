import { menuFor, ROLE_LABEL } from "@/lib/nav";
import { requireSession } from "@/lib/session";
import { logout } from "../login/actions";
import Shell from "./shell";

export default async function DashboardLayout({ children }) {
  const session = await requireSession();
  return (
    <Shell sections={menuFor(session.role)} name={session.name} roleLabel={ROLE_LABEL[session.role] ?? session.role} logoutAction={logout}>
      {children}
    </Shell>
  );
}
