import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/current-user";
import { hashPassword } from "@/lib/auth/password";
import { hasPermission, isValidRole, PERMISSIONS } from "@/lib/auth/permissions";
import { USER_LIST_SELECT } from "@/lib/auth/user-admin";

export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!hasPermission(user.role, PERMISSIONS.USERS_VIEW)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { searchParams } = new URL(request.url);
  const q = searchParams.get("q")?.trim().toLowerCase();
  const roleFilter = searchParams.get("role")?.trim();

  const users = await prisma.user.findMany({
    select: USER_LIST_SELECT,
    orderBy: { createdAt: "asc" },
  });

  const filtered = users.filter((u) => {
    if (roleFilter && isValidRole(roleFilter) && u.role !== roleFilter) {
      return false;
    }
    if (q && !u.name.toLowerCase().includes(q) && !u.email.toLowerCase().includes(q)) {
      return false;
    }
    return true;
  });

  return NextResponse.json({ users: filtered });
}

const CreateUserSchema = z.object({
  name: z.string().trim().min(1).max(200),
  email: z.string().trim().email(),
  password: z.string().min(8),
  role: z.enum(["ADMIN", "MANAGER", "USER"]),
});

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!hasPermission(user.role, PERMISSIONS.USERS_CREATE)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await request.json().catch(() => null);
  const parsed = CreateUserSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }

  const { name, email, password, role } = parsed.data;

  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    return NextResponse.json({ error: "Email already in use" }, { status: 409 });
  }

  const passwordHash = await hashPassword(password);
  const created = await prisma.user.create({
    data: { name, email, passwordHash, role },
    select: USER_LIST_SELECT,
  });

  return NextResponse.json({ user: created }, { status: 201 });
}
