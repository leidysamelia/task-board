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
};

export async function signAccessToken(claims: AccessTokenClaims): Promise<string> {
  return new SignJWT({ role: claims.role })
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

    return { userId: payload.sub, role: payload.role };
  } catch {
    // Covers bad signature, expired token, wrong issuer/audience, malformed input.
    return null;
  }
}
