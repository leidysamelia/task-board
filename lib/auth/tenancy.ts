import type { PrismaClient } from "@prisma/client";
import { prisma as defaultPrisma } from "@/lib/prisma";

// Every function here takes the Prisma client as an optional last argument
// (defaulting to the app's real singleton) purely so integration tests can
// point it at an isolated test database and exercise the real isolation
// logic end-to-end — no route handler or app code ever passes this
// argument, they all get the real `prisma` singleton automatically.

/**
 * The single, centralized tenant-resolution check: every route that touches
 * workspace-scoped data (boards, tasks, members) goes through this function
 * (directly or via the helpers below), so a deactivated tenant is
 * automatically locked out everywhere at once — nobody has to remember to
 * check `workspace.isActive` in each route handler.
 *
 * Returns null — treated identically to "not a member" — if the membership
 * doesn't exist OR the workspace has been deactivated. Callers should
 * respond 404 in both cases (never reveal which one it was).
 */
export async function getWorkspaceMembership(
  userId: string,
  workspaceId: string,
  db: PrismaClient = defaultPrisma
) {
  const membership = await db.membership.findUnique({
    where: { userId_workspaceId: { userId, workspaceId } },
    include: { workspace: true },
  });

  if (!membership || !membership.workspace.isActive) {
    return null;
  }

  return membership;
}

/** Loads a board and, if it exists, the caller's membership on its workspace. */
export async function getBoardWithMembership(
  userId: string,
  boardId: string,
  db: PrismaClient = defaultPrisma
) {
  const board = await db.board.findUnique({ where: { id: boardId } });
  if (!board) return { board: null, membership: null };
  const membership = await getWorkspaceMembership(userId, board.workspaceId, db);
  return { board, membership };
}

/** Loads a task (with its board) and the caller's membership on that board's workspace. */
export async function getTaskWithMembership(
  userId: string,
  taskId: string,
  db: PrismaClient = defaultPrisma
) {
  const task = await db.task.findUnique({
    where: { id: taskId },
    include: { board: true },
  });
  if (!task) return { task: null, membership: null };
  const membership = await getWorkspaceMembership(userId, task.board.workspaceId, db);
  return { task, membership };
}

/**
 * Picks a sensible default "active tenant" for the JWT's advisory `tenantId`
 * claim: if the user belongs to exactly one active workspace, that one;
 * otherwise `null` (zero, or more than one — ambiguous, so no default is
 * asserted). Used at login/refresh time only; never used for authorization.
 */
export async function resolveDefaultTenantId(
  userId: string,
  db: PrismaClient = defaultPrisma
): Promise<string | null> {
  const memberships = await db.membership.findMany({
    where: { userId, workspace: { isActive: true } },
    select: { workspaceId: true },
  });
  return memberships.length === 1 ? memberships[0].workspaceId : null;
}
