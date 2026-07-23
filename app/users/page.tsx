import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/current-user";
import { hasPermission, PERMISSIONS } from "@/lib/auth/permissions";
import { AdminShell } from "@/components/admin/AdminShell";
import { UsersView } from "@/components/users/UsersView";

export default async function UsersPage() {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login");
  }
  // Server-side gate — the proxy redirect and the hidden nav link are UX
  // convenience only; this check (plus every /api/users* endpoint's own
  // check) is what actually keeps non-admins out.
  if (!hasPermission(user.role, PERMISSIONS.USERS_VIEW)) {
    redirect("/");
  }

  return (
    <AdminShell user={user} active="users">
      <UsersView currentUser={user} />
    </AdminShell>
  );
}
