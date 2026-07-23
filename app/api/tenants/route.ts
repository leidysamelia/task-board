import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/current-user";
import { hasPermission, PERMISSIONS } from "@/lib/auth/permissions";
import { TENANT_SELECT } from "@/lib/auth/tenant-admin";

// Global tenant administration — deliberately separate from
// GET /api/workspaces (which returns only the caller's own workspaces).
// Everything here requires the global TENANTS_* permission set, never a
// per-workspace Membership role.
export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!hasPermission(user.role, PERMISSIONS.TENANTS_VIEW)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { searchParams } = new URL(request.url);
  const q = searchParams.get("q")?.trim().toLowerCase();

  const tenants = await prisma.workspace.findMany({
    select: TENANT_SELECT,
    orderBy: { createdAt: "asc" },
  });

  const filtered = q
    ? tenants.filter(
        (t) => t.name.toLowerCase().includes(q) || t.slug.toLowerCase().includes(q)
      )
    : tenants;

  return NextResponse.json({ tenants: filtered });
}

const SLUG_PATTERN = /^[a-z0-9]+(-[a-z0-9]+)*$/;

const CreateTenantSchema = z.object({
  name: z.string().trim().min(1).max(200),
  slug: z
    .string()
    .trim()
    .min(1)
    .max(60)
    .regex(SLUG_PATTERN, "Use lowercase letters, numbers, and hyphens only"),
});

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!hasPermission(user.role, PERMISSIONS.TENANTS_CREATE)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await request.json().catch(() => null);
  const parsed = CreateTenantSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }

  const existing = await prisma.workspace.findUnique({
    where: { slug: parsed.data.slug },
  });
  if (existing) {
    return NextResponse.json({ error: "Slug already in use" }, { status: 409 });
  }

  const created = await prisma.workspace.create({
    data: { name: parsed.data.name, slug: parsed.data.slug },
    select: TENANT_SELECT,
  });

  return NextResponse.json({ tenant: created }, { status: 201 });
}
