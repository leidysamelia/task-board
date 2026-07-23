import { NextRequest, NextResponse } from "next/server";
import { verifyAccessToken } from "@/lib/auth/jwt";
import { ACCESS_TOKEN_COOKIE } from "@/lib/auth/constants";

// This is a UX convenience only — it redirects instead of rendering a
// signed-out/unauthorized page. It is NOT the source of truth for
// authorization: every route handler and Server Component re-checks the
// session and role against the database independently (see
// `lib/current-user.ts`), because a JWT's claims can be stale (the account
// behind a still-unexpired access token may since have been deleted,
// deactivated, or had its role changed).
//
// Deliberately does NOT redirect an already-"authenticated" visitor away
// from /login based on JWT validity alone: doing so would contradict
// `getCurrentUser()`'s DB-backed check whenever the token is valid but its
// account no longer is (deleted/deactivated) — that combination previously
// produced an infinite redirect loop (proxy sends / -> /login because the
// page's DB check fails, then bounces /login -> / because the JWT still
// looks valid). Letting /login always render is the safe default; a
// genuinely signed-in user who lands here can just navigate away or log in
// again.
const PUBLIC_PATHS = new Set(["/login"]);

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (PUBLIC_PATHS.has(pathname)) {
    return NextResponse.next();
  }

  const token = request.cookies.get(ACCESS_TOKEN_COOKIE)?.value;
  const claims = token ? await verifyAccessToken(token) : null;

  if (!claims) {
    return NextResponse.redirect(new URL("/login", request.url));
  }

  // Coarse, JWT-role-only check — a UX shortcut, not the real gate (see
  // the Server Component + every /api/users*|/api/tenants* route, which
  // re-check via `hasPermission()` against the database-verified role).
  const isAdminSection = pathname.startsWith("/users") || pathname.startsWith("/tenants");
  if (isAdminSection && claims.role !== "ADMIN") {
    return NextResponse.redirect(new URL("/", request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico).*)"],
};
