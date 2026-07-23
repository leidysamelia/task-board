import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/current-user";
import { hasPermission, PERMISSIONS } from "@/lib/auth/permissions";
import { TENANT_SELECT } from "@/lib/auth/tenant-admin";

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

  const { id } = await params;
  const tenant = await prisma.workspace.findUnique({
    where: { id },
    select: TENANT_SELECT,
  });
  if (!tenant) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  return NextResponse.json({ tenant });
}

// `slug` is intentionally not editable here — it's a stable identifier other
// systems/URLs may reference; changing it is out of scope for this pass.
const UpdateTenantSchema = z.object({
  name: z.string().trim().min(1).max(200).optional(),
  isActive: z.boolean().optional(),
});

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  const parsed = UpdateTenantSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }

  const changingName = parsed.data.name !== undefined;
  const changingStatus = parsed.data.isActive !== undefined;

  if (changingName && !hasPermission(user.role, PERMISSIONS.TENANTS_EDIT)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  if (changingStatus && !hasPermission(user.role, PERMISSIONS.TENANTS_TOGGLE_STATUS)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  if (!changingName && !changingStatus) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id } = await params;
  const existing = await prisma.workspace.findUnique({ where: { id } });
  if (!existing) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const updated = await prisma.workspace.update({
    where: { id },
    data: {
      ...(changingName ? { name: parsed.data.name } : {}),
      ...(changingStatus ? { isActive: parsed.data.isActive } : {}),
    },
    select: TENANT_SELECT,
  });

  return NextResponse.json({ tenant: updated });
}

// No DELETE: tenants are never hard-deleted while boards/memberships may
// reference them — deactivating (`isActive: false` via PATCH) is the only
// supported way to retire one. See docs/multitenancy.md.
