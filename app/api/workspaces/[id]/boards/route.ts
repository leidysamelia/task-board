import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/current-user";
import { getWorkspaceMembership } from "@/lib/auth/tenancy";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id: workspaceId } = await params;

  const membership = await getWorkspaceMembership(user.id, workspaceId);
  if (!membership) {
    // 404 rather than 403 — don't confirm the workspace even exists to a
    // caller who isn't a member of it.
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const boards = await prisma.board.findMany({
    where: { workspaceId },
    orderBy: { createdAt: "asc" },
  });

  return NextResponse.json({ boards });
}
