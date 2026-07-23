import type { PrismaClient } from "@prisma/client";
import { prisma as defaultPrisma } from "@/lib/prisma";

// Fields safe to send to the client for tenant administration — includes
// lightweight counts so an admin can see the blast radius before
// deactivating a tenant, without a separate round trip.
export const TENANT_SELECT = {
  id: true,
  name: true,
  slug: true,
  isActive: true,
  createdAt: true,
  updatedAt: true,
  _count: { select: { memberships: true, boards: true } },
} as const;

/** Mirrors countActiveAdmins in lib/auth/user-admin.ts, scoped to one tenant's owners. */
export function countActiveOwners(
  workspaceId: string,
  excludeUserId?: string,
  db: PrismaClient = defaultPrisma
): Promise<number> {
  return db.membership.count({
    where: {
      workspaceId,
      role: "owner",
      user: { isActive: true },
      ...(excludeUserId ? { userId: { not: excludeUserId } } : {}),
    },
  });
}
