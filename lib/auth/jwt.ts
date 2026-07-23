import { SignJWT, jwtVerify } from "jose";

const ISSUER = "task-board";
const AUDIENCE = "task-board-app";

function getSecretKey() {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw new Error("JWT_SECRET is not set");
  }
  return new TextEncoder().encode(secret);
}

function accessTokenTtlMinutes() {
  return Number(process.env.ACCESS_TOKEN_TTL_MIN ?? 15);
}

export type AccessTokenClaims = {
  userId: string;
  role: string;
  // Advisory only — a UX hint for "which workspace was active last", never
  // an authorization source. Every tenant-scoped route re-verifies
  // Membership (and Workspace.isActive) against the database on every
  // request regardless of this claim; see lib/auth/tenancy.ts. A user with
  // zero or more than one workspace has this as `null` until they pick one
  // via POST /api/auth/active-tenant.
  tenantId: string | null;
};

export async function signAccessToken(claims: AccessTokenClaims): Promise<string> {
  return new SignJWT({ role: claims.role, tenantId: claims.tenantId })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(claims.userId)
    .setIssuedAt()
    .setIssuer(ISSUER)
    .setAudience(AUDIENCE)
    .setExpirationTime(`${accessTokenTtlMinutes()}m`)
    .sign(getSecretKey());
}

export async function verifyAccessToken(
  token: string
): Promise<AccessTokenClaims | null> {
  try {
    const { payload } = await jwtVerify(token, getSecretKey(), {
      issuer: ISSUER,
      audience: AUDIENCE,
    });

    if (typeof payload.sub !== "string" || typeof payload.role !== "string") {
      return null;
    }
    if (payload.tenantId !== null && typeof payload.tenantId !== "string") {
      return null;
    }

    return {
      userId: payload.sub,
      role: payload.role,
      tenantId: (payload.tenantId as string | null) ?? null,
    };
  } catch {
    // Covers bad signature, expired token, wrong issuer/audience, malformed input.
    return null;
  }
}
