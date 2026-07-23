import path from "path";
import { PrismaClient } from "@prisma/client";
import { hashPassword } from "@/lib/auth/password";

// A dedicated SQLite database, isolated from prisma/dev.db, so these tests
// never touch (or get polluted by) real development data. Created/migrated
// via `npm run pretest` (DATABASE_URL=file:./prisma/test.db prisma migrate
// deploy) before `vitest run`.
export const testPrisma = new PrismaClient({
  datasources: {
    db: { url: `file:${path.resolve(__dirname, "../../../prisma/test.db")}` },
  },
});

export async function resetTestDb() {
  await testPrisma.refreshToken.deleteMany();
  await testPrisma.task.deleteMany();
  await testPrisma.board.deleteMany();
  await testPrisma.membership.deleteMany();
  await testPrisma.workspace.deleteMany();
  await testPrisma.user.deleteMany();
}

export async function seedTenantFixture(opts: {
  slug: string;
  name: string;
  ownerEmail: string;
  memberEmail: string;
}) {
  const passwordHash = await hashPassword("test-password-123");

  const tenant = await testPrisma.workspace.create({
    data: { name: opts.name, slug: opts.slug },
  });

  const owner = await testPrisma.user.create({
    data: {
      name: `${opts.name} Owner`,
      email: opts.ownerEmail,
      passwordHash,
      role: "USER",
    },
  });
  const member = await testPrisma.user.create({
    data: {
      name: `${opts.name} Member`,
      email: opts.memberEmail,
      passwordHash,
      role: "USER",
    },
  });

  await testPrisma.membership.create({
    data: { userId: owner.id, workspaceId: tenant.id, role: "owner" },
  });
  await testPrisma.membership.create({
    data: { userId: member.id, workspaceId: tenant.id, role: "member" },
  });

  const board = await testPrisma.board.create({
    data: { name: `${opts.name} Board`, workspaceId: tenant.id },
  });
  const task = await testPrisma.task.create({
    data: { title: `${opts.name} Task`, boardId: board.id, assigneeId: owner.id },
  });

  return { tenant, owner, member, board, task };
}
