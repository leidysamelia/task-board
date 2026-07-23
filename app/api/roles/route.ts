import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/current-user";
import { hasPermission, PERMISSIONS, ROLES } from "@/lib/auth/permissions";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!hasPermission(user.role, PERMISSIONS.USERS_VIEW)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  return NextResponse.json({ roles: ROLES });
}
