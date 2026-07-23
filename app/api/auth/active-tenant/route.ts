import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/current-user";
import { setSessionCookies } from "@/lib/auth/session";
import { getWorkspaceMembership } from "@/lib/auth/tenancy";

const BodySchema = z.object({ workspaceId: z.string().min(1) });

/**
 * Lets a user who belongs to more than one (active) workspace pick which one
 * is "active" for JWT-claim/UX purposes. The requested workspaceId is never
 * trusted on its own — it's only honored if `getWorkspaceMembership` finds a
 * real, active Membership row for this user, exactly like every other
 * tenant-scoped route. A rejected switch never reveals whether the workspace
 * exists at all, only that this user can't switch to it.
 */
export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  const parsed = BodySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }

  const membership = await getWorkspaceMembership(user.id, parsed.data.workspaceId);
  if (!membership) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  await setSessionCookies(user.id, user.role, parsed.data.workspaceId);

  return NextResponse.json({ tenantId: parsed.data.workspaceId });
}
