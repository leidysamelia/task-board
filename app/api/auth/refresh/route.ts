import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  clearSessionCookies,
  getRefreshTokenFromCookies,
  setRefreshTokenCookie,
  setSessionCookies,
} from "@/lib/auth/session";
import { rotateRefreshToken } from "@/lib/auth/tokens";

export async function POST() {
  const presented = await getRefreshTokenFromCookies();
  if (!presented) {
    return NextResponse.json({ error: "No session" }, { status: 401 });
  }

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

  await setSessionCookies(user.id, user.role);
  await setRefreshTokenCookie(result.token);

  return NextResponse.json({ ok: true });
}
