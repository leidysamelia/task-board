import crypto from "crypto";
import { prisma } from "@/lib/prisma";

function refreshTokenTtlDays() {
  return Number(process.env.REFRESH_TOKEN_TTL_DAYS ?? 30);
}

function hashToken(token: string): string {
  return crypto.createHash("sha256").update(token).digest("hex");
}

function generateOpaqueToken(): string {
  return crypto.randomBytes(48).toString("base64url");
}

export async function issueRefreshToken(
  userId: string
): Promise<{ token: string; expiresAt: Date }> {
  const token = generateOpaqueToken();
  const expiresAt = new Date(
    Date.now() + refreshTokenTtlDays() * 24 * 60 * 60 * 1000
  );

  await prisma.refreshToken.create({
    data: { userId, tokenHash: hashToken(token), expiresAt },
  });

  return { token, expiresAt };
}

export type RotateResult =
  | { status: "ok"; userId: string; token: string; expiresAt: Date }
  | { status: "invalid" }
  | { status: "reused" };

/**
 * Validates and rotates a refresh token. A presented token that's already
 * been revoked (i.e. reused) is treated as a signal of token theft: the
 * user's entire refresh-token chain is revoked, forcing a fresh login.
 */
export async function rotateRefreshToken(
  presentedToken: string
): Promise<RotateResult> {
  const tokenHash = hashToken(presentedToken);
  const record = await prisma.refreshToken.findUnique({ where: { tokenHash } });

  if (!record) {
    return { status: "invalid" };
  }

  if (record.revokedAt) {
    await revokeAllUserRefreshTokens(record.userId);
    return { status: "reused" };
  }

  if (record.expiresAt.getTime() < Date.now()) {
    return { status: "invalid" };
  }

  const { token: nextToken, expiresAt } = await issueRefreshToken(record.userId);

  await prisma.refreshToken.update({
    where: { id: record.id },
    data: { revokedAt: new Date(), replacedByTokenHash: hashToken(nextToken) },
  });

  return { status: "ok", userId: record.userId, token: nextToken, expiresAt };
}

export async function revokeRefreshToken(presentedToken: string): Promise<void> {
  await prisma.refreshToken.updateMany({
    where: { tokenHash: hashToken(presentedToken), revokedAt: null },
    data: { revokedAt: new Date() },
  });
}

export async function revokeAllUserRefreshTokens(userId: string): Promise<void> {
  await prisma.refreshToken.updateMany({
    where: { userId, revokedAt: null },
    data: { revokedAt: new Date() },
  });
}
