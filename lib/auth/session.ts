import { cookies } from "next/headers";
import { signAccessToken, verifyAccessToken, type AccessTokenClaims } from "@/lib/auth/jwt";
import {
  ACCESS_TOKEN_COOKIE,
  REFRESH_TOKEN_COOKIE,
  REFRESH_COOKIE_PATH,
} from "@/lib/auth/constants";

export { ACCESS_TOKEN_COOKIE, REFRESH_TOKEN_COOKIE };

function isProd() {
  return process.env.NODE_ENV === "production";
}

function accessTokenTtlSeconds() {
  return Number(process.env.ACCESS_TOKEN_TTL_MIN ?? 15) * 60;
}

function refreshTokenTtlSeconds() {
  return Number(process.env.REFRESH_TOKEN_TTL_DAYS ?? 30) * 24 * 60 * 60;
}

export async function setSessionCookies(
  userId: string,
  role: string,
  tenantId: string | null = null
) {
  const accessToken = await signAccessToken({ userId, role, tenantId });
  const store = await cookies();

  store.set(ACCESS_TOKEN_COOKIE, accessToken, {
    httpOnly: true,
    secure: isProd(),
    sameSite: "lax",
    path: "/",
    maxAge: accessTokenTtlSeconds(),
  });

  return accessToken;
}

export async function setRefreshTokenCookie(token: string) {
  const store = await cookies();
  store.set(REFRESH_TOKEN_COOKIE, token, {
    httpOnly: true,
    secure: isProd(),
    sameSite: "lax",
    path: REFRESH_COOKIE_PATH,
    maxAge: refreshTokenTtlSeconds(),
  });
}

export async function clearSessionCookies() {
  const store = await cookies();
  store.set(ACCESS_TOKEN_COOKIE, "", {
    httpOnly: true,
    secure: isProd(),
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
  store.set(REFRESH_TOKEN_COOKIE, "", {
    httpOnly: true,
    secure: isProd(),
    sameSite: "lax",
    path: REFRESH_COOKIE_PATH,
    maxAge: 0,
  });
}

export async function getRefreshTokenFromCookies(): Promise<string | null> {
  const store = await cookies();
  return store.get(REFRESH_TOKEN_COOKIE)?.value ?? null;
}

/**
 * Verifies the access-token cookie's signature/expiry/issuer/audience and
 * returns its claims. This never touches the database — callers that need an
 * authorization decision (not just "is this JWT well-formed") must re-check
 * the user's current role/isActive against the database (see
 * `getCurrentUser()` in `lib/current-user.ts`), since a role change or
 * deactivation must not wait for this token to expire.
 */
export async function getSessionClaims(): Promise<AccessTokenClaims | null> {
  const store = await cookies();
  const token = store.get(ACCESS_TOKEN_COOKIE)?.value;
  if (!token) return null;
  return verifyAccessToken(token);
}
