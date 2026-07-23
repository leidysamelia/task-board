import { NextResponse } from "next/server";
import { clearSessionCookies, getRefreshTokenFromCookies } from "@/lib/auth/session";
import { revokeRefreshToken } from "@/lib/auth/tokens";

export async function POST() {
  const presented = await getRefreshTokenFromCookies();
  if (presented) {
    await revokeRefreshToken(presented);
  }
  await clearSessionCookies();
  return NextResponse.json({ ok: true });
}
