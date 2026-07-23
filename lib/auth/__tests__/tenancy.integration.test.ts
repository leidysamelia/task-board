import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  getBoardWithMembership,
  getTaskWithMembership,
  getWorkspaceMembership,
  resolveDefaultTenantId,
} from "@/lib/auth/tenancy";
import { countActiveOwners } from "@/lib/auth/tenant-admin";
import { resetTestDb, seedTenantFixture, testPrisma } from "./test-db";

/**
 * Real, database-backed isolation tests — two tenants (A/B), no mocks. Every
 * assertion here exercises the exact functions every route handler uses
 * (`lib/auth/tenancy.ts`), just against a dedicated `prisma/test.db` instead
 * of the dev database (see `test-db.ts`).
 */
describe("tenant isolation", () => {
  let tenantA: Awaited<ReturnType<typeof seedTenantFixture>>;
  let tenantB: Awaited<ReturnType<typeof seedTenantFixture>>;
  let globalAdmin: { id: string };

  beforeAll(async () => {
    await resetTestDb();
    tenantA = await seedTenantFixture({
      slug: "tenant-a",
      name: "Tenant A",
      ownerEmail: "owner-a@test.local",
      memberEmail: "member-a@test.local",
    });
    tenantB = await seedTenantFixture({
      slug: "tenant-b",
      name: "Tenant B",
      ownerEmail: "owner-b@test.local",
      memberEmail: "member-b@test.local",
    });
    // A global ADMIN who belongs to neither tenant — used to prove the
    // global role does not implicitly grant tenant data access.
    globalAdmin = await testPrisma.user.create({
      data: {
        name: "Global Admin",
        email: "admin@test.local",
        passwordHash: "unused-in-these-tests",
        role: "ADMIN",
      },
    });
  });

  afterAll(async () => {
    await resetTestDb();
    await testPrisma.$disconnect();
  });

  it("lets a Tenant A user see their own tenant's board and task", async () => {
    const membership = await getWorkspaceMembership(
      tenantA.owner.id,
      tenantA.tenant.id,
      testPrisma
    );
    expect(membership?.role).toBe("owner");

    const { board, membership: boardMembership } = await getBoardWithMembership(
      tenantA.owner.id,
      tenantA.board.id,
      testPrisma
    );
    expect(board?.id).toBe(tenantA.board.id);
    expect(boardMembership).not.toBeNull();

    const { task, membership: taskMembership } = await getTaskWithMembership(
      tenantA.owner.id,
      tenantA.task.id,
      testPrisma
    );
    expect(task?.id).toBe(tenantA.task.id);
    expect(taskMembership).not.toBeNull();
  });

  it("never lets a Tenant A user read Tenant B's workspace/board/task", async () => {
    await expect(
      getWorkspaceMembership(tenantA.owner.id, tenantB.tenant.id, testPrisma)
    ).resolves.toBeNull();

    const { membership: boardMembership } = await getBoardWithMembership(
      tenantA.owner.id,
      tenantB.board.id,
      testPrisma
    );
    expect(boardMembership).toBeNull();

    const { membership: taskMembership } = await getTaskWithMembership(
      tenantA.owner.id,
      tenantB.task.id,
      testPrisma
    );
    expect(taskMembership).toBeNull();
  });

  it("never lets a Tenant B user read Tenant A's workspace/board/task (symmetric check)", async () => {
    await expect(
      getWorkspaceMembership(tenantB.member.id, tenantA.tenant.id, testPrisma)
    ).resolves.toBeNull();

    const { membership } = await getBoardWithMembership(
      tenantB.member.id,
      tenantA.board.id,
      testPrisma
    );
    expect(membership).toBeNull();
  });

  it("a valid-looking task id from another tenant produces no membership, even though the id exists (IDOR)", async () => {
    // tenantB.task.id is a real, valid id — just not in tenantA's tenant.
    const { task, membership } = await getTaskWithMembership(
      tenantA.member.id,
      tenantB.task.id,
      testPrisma
    );
    // The row is found (so callers can tell 404-not-a-member apart from
    // truly nonexistent only for their own diagnostics) but membership is
    // null, which is what every route actually checks before responding.
    expect(task).not.toBeNull();
    expect(membership).toBeNull();
  });

  it("does not grant a global ADMIN implicit access to tenant data they aren't a member of", async () => {
    // This is the crux of "no implicit global access via role alone":
    // ADMIN's permissions (users:*, tenants:*) are a completely separate
    // axis from Membership — checked here directly.
    await expect(
      getWorkspaceMembership(globalAdmin.id, tenantA.tenant.id, testPrisma)
    ).resolves.toBeNull();
    await expect(
      getWorkspaceMembership(globalAdmin.id, tenantB.tenant.id, testPrisma)
    ).resolves.toBeNull();
  });

  it("locks out every member of a tenant the instant it is deactivated, and restores access on reactivation", async () => {
    await testPrisma.workspace.update({
      where: { id: tenantA.tenant.id },
      data: { isActive: false },
    });

    await expect(
      getWorkspaceMembership(tenantA.owner.id, tenantA.tenant.id, testPrisma)
    ).resolves.toBeNull();
    await expect(
      getWorkspaceMembership(tenantA.member.id, tenantA.tenant.id, testPrisma)
    ).resolves.toBeNull();

    // Tenant B is unaffected.
    await expect(
      getWorkspaceMembership(tenantB.owner.id, tenantB.tenant.id, testPrisma)
    ).resolves.not.toBeNull();

    await testPrisma.workspace.update({
      where: { id: tenantA.tenant.id },
      data: { isActive: true },
    });
    await expect(
      getWorkspaceMembership(tenantA.owner.id, tenantA.tenant.id, testPrisma)
    ).resolves.not.toBeNull();
  });

  it("resolveDefaultTenantId returns the single workspace a user belongs to, and null otherwise", async () => {
    await expect(
      resolveDefaultTenantId(tenantA.owner.id, testPrisma)
    ).resolves.toBe(tenantA.tenant.id);

    // Belongs to zero active workspaces.
    await expect(resolveDefaultTenantId(globalAdmin.id, testPrisma)).resolves.toBeNull();

    // Belongs to two: ambiguous, no default asserted.
    const dual = await testPrisma.user.create({
      data: {
        name: "Dual Member",
        email: "dual@test.local",
        passwordHash: "unused",
        role: "USER",
      },
    });
    await testPrisma.membership.create({
      data: { userId: dual.id, workspaceId: tenantA.tenant.id, role: "member" },
    });
    await testPrisma.membership.create({
      data: { userId: dual.id, workspaceId: tenantB.tenant.id, role: "member" },
    });
    await expect(resolveDefaultTenantId(dual.id, testPrisma)).resolves.toBeNull();
  });

  it("counts a tenant's active owners correctly and excludes a given user on request", async () => {
    await expect(countActiveOwners(tenantA.tenant.id, undefined, testPrisma)).resolves.toBe(1);
    await expect(
      countActiveOwners(tenantA.tenant.id, tenantA.owner.id, testPrisma)
    ).resolves.toBe(0);
  });
});
