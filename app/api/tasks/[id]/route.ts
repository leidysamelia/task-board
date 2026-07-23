import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/current-user";
import { getTaskWithMembership } from "@/lib/auth/tenancy";

const VALID_STATUSES = ["todo", "doing", "done"];

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id: taskId } = await params;

  // The task id alone doesn't tell us the workspace — walk task -> board ->
  // workspace before trusting it (this is the IDOR fix from VULN_MAP).
  const { task, membership } = await getTaskWithMembership(user.id, taskId);
  if (!task || !membership) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const body = await request.json();

  const data: { title?: string; status?: string; assigneeId?: string | null } =
    {};

  if (typeof body.title === "string" && body.title.trim()) {
    data.title = body.title.trim();
  }
  if (typeof body.status === "string" && VALID_STATUSES.includes(body.status)) {
    data.status = body.status;
  }
  if (body.assigneeId === null || typeof body.assigneeId === "string") {
    data.assigneeId = body.assigneeId;
  }

  const updated = await prisma.task.update({
    where: { id: taskId },
    data,
    include: { assignee: true },
  });

  return NextResponse.json({ task: updated });
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id: taskId } = await params;

  const { task, membership } = await getTaskWithMembership(user.id, taskId);
  if (!task || !membership) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  await prisma.task.delete({ where: { id: taskId } });

  return NextResponse.json({ ok: true });
}
