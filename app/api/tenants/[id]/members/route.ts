import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/current-user";
import { hasPermission, PERMISSIONS } from "@/lib/auth/permissions";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!hasPermission(user.role, PERMISSIONS.TENANTS_VIEW)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id: workspaceId } = await params;
  const tenant = await prisma.workspace.findUnique({ where: { id: workspaceId } });
  if (!tenant) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const memberships = await prisma.membership.findMany({
    where: { workspaceId },
    include: { user: { select: { id: true, name: true, email: true, isActive: true } } },
    orderBy: { createdAt: "asc" },
  });

  return NextResponse.json({
    members: memberships.map((m) => ({
      userId: m.user.id,
      name: m.user.name,
      email: m.user.email,
      userIsActive: m.user.isActive,
      role: m.role,
      memberSince: m.createdAt,
    })),
  });
}

const AddMemberSchema = z.object({
  userId: z.string().min(1),
  role: z.enum(["owner", "member"]),
});

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!hasPermission(user.role, PERMISSIONS.TENANTS_MANAGE_MEMBERS)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id: workspaceId } = await params;
  const tenant = await prisma.workspace.findUnique({ where: { id: workspaceId } });
  if (!tenant) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const body = await request.json().catch(() => null);
  const parsed = AddMemberSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }

  const targetUser = await prisma.user.findUnique({
    where: { id: parsed.data.userId },
  });
  if (!targetUser) {
    return NextResponse.json({ error: "User not found" }, { status: 404 });
  }

  const existing = await prisma.membership.findUnique({
    where: {
      userId_workspaceId: { userId: parsed.data.userId, workspaceId },
    },
  });
  if (existing) {
    return NextResponse.json(
      { error: "User already belongs to this tenant" },
      { status: 409 }
    );
  }

  const membership = await prisma.membership.create({
    data: { userId: parsed.data.userId, workspaceId, role: parsed.data.role },
  });

  return NextResponse.json({ membership }, { status: 201 });
}
