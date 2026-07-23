import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  clearSessionCookies,
  getRefreshTokenFromCookies,
  getSessionClaims,
  setRefreshTokenCookie,
  setSessionCookies,
} from "@/lib/auth/session";
import { rotateRefreshToken } from "@/lib/auth/tokens";
import { getWorkspaceMembership, resolveDefaultTenantId } from "@/lib/auth/tenancy";

export async function POST() {
  const presented = await getRefreshTokenFromCookies();
  if (!presented) {
    return NextResponse.json({ error: "No session" }, { status: 401 });
  }

  // Read before rotating — this is the tenant the (still-valid, about to
  // expire) access token was carrying, if any.
  const previousClaims = await getSessionClaims();

  const result = await rotateRefreshToken(presented);

  if (result.status !== "ok") {
    await clearSessionCookies();
    return NextResponse.json({ error: "Invalid session" }, { status: 401 });
  }

  const user = await prisma.user.findUnique({ where: { id: result.userId } });
  if (!user || !user.isActive) {
    await clearSessionCookies();
    return NextResponse.json({ error: "Invalid session" }, { status: 401 });
  }

  // Keep the previously active tenant if the user is still (actively) a
  // member of it; otherwise fall back to the single-workspace default.
  // Never trusts the claim alone — re-verified against Membership here.
  const stillMember =
    previousClaims?.tenantId &&
    (await getWorkspaceMembership(user.id, previousClaims.tenantId));
  const tenantId = stillMember
    ? previousClaims!.tenantId
    : await resolveDefaultTenantId(user.id);

  await setSessionCookies(user.id, user.role, tenantId);
  await setRefreshTokenCookie(result.token);

  return NextResponse.json({ ok: true, tenantId });
}
