import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/current-user";
import { hasPermission, PERMISSIONS } from "@/lib/auth/permissions";
import { countActiveAdmins, USER_LIST_SELECT } from "@/lib/auth/user-admin";
import { revokeAllUserRefreshTokens } from "@/lib/auth/tokens";

const StatusSchema = z.object({ isActive: z.boolean() });

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!hasPermission(user.role, PERMISSIONS.USERS_TOGGLE_STATUS)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id } = await params;

  if (id === user.id) {
    return NextResponse.json(
      { error: "You cannot change your own active status" },
      { status: 409 }
    );
  }

  const body = await request.json().catch(() => null);
  const parsed = StatusSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }

  const target = await prisma.user.findUnique({ where: { id } });
  if (!target) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  if (!parsed.data.isActive && target.role === "ADMIN") {
    const remaining = await countActiveAdmins(target.id);
    if (remaining === 0) {
      return NextResponse.json(
        { error: "Cannot deactivate the last active admin" },
        { status: 409 }
      );
    }
  }

  const updated = await prisma.user.update({
    where: { id },
    data: { isActive: parsed.data.isActive },
    select: USER_LIST_SELECT,
  });

  if (!parsed.data.isActive) {
    await revokeAllUserRefreshTokens(id);
  }

  return NextResponse.json({ user: updated });
}
