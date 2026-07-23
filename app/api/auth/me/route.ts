import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/current-user";
import { getSessionClaims } from "@/lib/auth/session";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const claims = await getSessionClaims();
  return NextResponse.json({ user, tenantId: claims?.tenantId ?? null });
}
