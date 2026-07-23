import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/current-user";
import { hasPermission, PERMISSIONS } from "@/lib/auth/permissions";
import { AdminShell } from "@/components/admin/AdminShell";
import { TenantsView } from "@/components/tenants/TenantsView";

export default async function TenantsPage() {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login");
  }
  // Server-side gate — same defense-in-depth pattern as /users: the proxy
  // redirect and the hidden nav link are UX only. This check, plus every
  // /api/tenants* endpoint's own check, is the real barrier.
  if (!hasPermission(user.role, PERMISSIONS.TENANTS_VIEW)) {
    redirect("/");
  }

  return (
    <AdminShell user={user} active="tenants">
      <TenantsView />
    </AdminShell>
  );
}
