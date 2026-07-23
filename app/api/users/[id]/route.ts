import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/current-user";
import { hasPermission, PERMISSIONS } from "@/lib/auth/permissions";
import { countActiveAdmins, USER_LIST_SELECT } from "@/lib/auth/user-admin";
import { revokeAllUserRefreshTokens } from "@/lib/auth/tokens";

const UpdateUserSchema = z.object({
  name: z.string().trim().min(1).max(200).optional(),
  email: z.string().trim().email().optional(),
  role: z.enum(["ADMIN", "MANAGER", "USER"]).optional(),
});

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!hasPermission(user.role, PERMISSIONS.USERS_EDIT)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id } = await params;
  const target = await prisma.user.findUnique({ where: { id } });
  if (!target) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const body = await request.json().catch(() => null);
  const parsed = UpdateUserSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }
  const { name, email, role } = parsed.data;

  const changingRole = role !== undefined && role !== target.role;

  if (changingRole) {
    if (!hasPermission(user.role, PERMISSIONS.USERS_ASSIGN_ROLE)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    if (id === user.id) {
      return NextResponse.json(
        { error: "You cannot change your own role" },
        { status: 409 }
      );
    }
    if (target.role === "ADMIN" && role !== "ADMIN") {
      const remaining = await countActiveAdmins(target.id);
      if (remaining === 0) {
        return NextResponse.json(
          { error: "Cannot remove the last active admin" },
          { status: 409 }
        );
      }
    }
  }

  if (email && email !== target.email) {
    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      return NextResponse.json({ error: "Email already in use" }, { status: 409 });
    }
  }

  const updated = await prisma.user.update({
    where: { id },
    data: {
      ...(name !== undefined ? { name } : {}),
      ...(email !== undefined ? { email } : {}),
      ...(changingRole ? { role } : {}),
    },
    select: USER_LIST_SELECT,
  });

  // A role downgrade should not wait out the old access token — force
  // re-login so the new (lower) role takes effect immediately.
  if (changingRole) {
    await revokeAllUserRefreshTokens(id);
  }

  return NextResponse.json({ user: updated });
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!hasPermission(user.role, PERMISSIONS.USERS_DELETE)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id } = await params;

  if (id === user.id) {
    return NextResponse.json(
      { error: "You cannot delete your own account" },
      { status: 409 }
    );
  }

  const target = await prisma.user.findUnique({ where: { id } });
  if (!target) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  if (target.role === "ADMIN") {
    const remaining = await countActiveAdmins(target.id);
    if (remaining === 0) {
      return NextResponse.json(
        { error: "Cannot delete the last active admin" },
        { status: 409 }
      );
    }
  }

  // Schema-safe by design: Membership cascades, Task.assigneeId is set null.
  await prisma.user.delete({ where: { id } });

  return NextResponse.json({ ok: true });
}
