import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/current-user";
import { getBoardWithMembership } from "@/lib/auth/tenancy";

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id: boardId } = await params;

  const { board, membership } = await getBoardWithMembership(user.id, boardId);
  if (!board || !membership) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  // Deleting a board is an owner-only action within its workspace.
  if (membership.role !== "owner") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  await prisma.board.delete({ where: { id: boardId } });

  return NextResponse.json({ ok: true });
}
