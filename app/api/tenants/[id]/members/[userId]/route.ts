import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/current-user";
import { hasPermission, PERMISSIONS } from "@/lib/auth/permissions";
import { countActiveOwners } from "@/lib/auth/tenant-admin";

const UpdateMemberSchema = z.object({ role: z.enum(["owner", "member"]) });

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string; userId: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!hasPermission(user.role, PERMISSIONS.TENANTS_MANAGE_MEMBERS)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id: workspaceId, userId } = await params;
  const membership = await prisma.membership.findUnique({
    where: { userId_workspaceId: { userId, workspaceId } },
  });
  if (!membership) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const body = await request.json().catch(() => null);
  const parsed = UpdateMemberSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }

  if (membership.role === "owner" && parsed.data.role !== "owner") {
    const remaining = await countActiveOwners(workspaceId, userId);
    if (remaining === 0) {
      return NextResponse.json(
        { error: "Cannot demote the last owner of this tenant" },
        { status: 409 }
      );
    }
  }

  const updated = await prisma.membership.update({
    where: { id: membership.id },
    data: { role: parsed.data.role },
  });

  return NextResponse.json({ membership: updated });
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string; userId: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!hasPermission(user.role, PERMISSIONS.TENANTS_MANAGE_MEMBERS)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id: workspaceId, userId } = await params;
  const membership = await prisma.membership.findUnique({
    where: { userId_workspaceId: { userId, workspaceId } },
  });
  if (!membership) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  if (membership.role === "owner") {
    const remaining = await countActiveOwners(workspaceId, userId);
    if (remaining === 0) {
      return NextResponse.json(
        { error: "Cannot remove the last owner of this tenant" },
        { status: 409 }
      );
    }
  }

  await prisma.membership.delete({ where: { id: membership.id } });

  return NextResponse.json({ ok: true });
}
