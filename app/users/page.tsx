import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/current-user";
import { hasPermission, PERMISSIONS } from "@/lib/auth/permissions";
import { UsersShell } from "@/components/users/UsersShell";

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

  return <UsersShell user={user} />;
}
