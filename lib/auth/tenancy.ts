import { prisma } from "@/lib/prisma";

export function getWorkspaceMembership(userId: string, workspaceId: string) {
  return prisma.membership.findUnique({
    where: { userId_workspaceId: { userId, workspaceId } },
  });
}

/** Loads a board and, if it exists, the caller's membership on its workspace. */
export async function getBoardWithMembership(userId: string, boardId: string) {
  const board = await prisma.board.findUnique({ where: { id: boardId } });
  if (!board) return { board: null, membership: null };
  const membership = await getWorkspaceMembership(userId, board.workspaceId);
  return { board, membership };
}

/** Loads a task (with its board) and the caller's membership on that board's workspace. */
export async function getTaskWithMembership(userId: string, taskId: string) {
  const task = await prisma.task.findUnique({
    where: { id: taskId },
    include: { board: true },
  });
  if (!task) return { task: null, membership: null };
  const membership = await getWorkspaceMembership(userId, task.board.workspaceId);
  return { task, membership };
}
