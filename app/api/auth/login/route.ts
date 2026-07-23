import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { verifyPassword } from "@/lib/auth/password";
import { setSessionCookies, setRefreshTokenCookie } from "@/lib/auth/session";
import { issueRefreshToken } from "@/lib/auth/tokens";
import { clientIpFromRequest, isRateLimited } from "@/lib/auth/rate-limit";
import { resolveDefaultTenantId } from "@/lib/auth/tenancy";

const LoginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

// A real bcrypt hash of a value nobody's password will ever be, compared
// against on every failed lookup so a missing user takes the same time as a
// wrong password — prevents timing-based and response-based user enumeration.
const DUMMY_HASH =
  "$2b$12$XuAeu3QQheZ1jNjNCjtYB.ItuYlOOm0ji8ry2GCem6aw3qibq3coi";

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const parsed = LoginSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }

  const { email, password } = parsed.data;

  const rateLimitKey = `${clientIpFromRequest(request)}:${email.toLowerCase()}`;
  if (isRateLimited(rateLimitKey)) {
    return NextResponse.json(
      { error: "Too many attempts. Try again later." },
      { status: 429 }
    );
  }

  const user = await prisma.user.findUnique({ where: { email } });
  const passwordOk = await verifyPassword(password, user?.passwordHash ?? DUMMY_HASH);

  if (!user || !user.isActive || !passwordOk) {
    return NextResponse.json(
      { error: "Invalid email or password" },
      { status: 401 }
    );
  }

  const tenantId = await resolveDefaultTenantId(user.id);
  await setSessionCookies(user.id, user.role, tenantId);
  const { token } = await issueRefreshToken(user.id);
  await setRefreshTokenCookie(token);

  return NextResponse.json({
    user: { id: user.id, name: user.name, email: user.email, role: user.role },
    tenantId,
  });
}
