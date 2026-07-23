import { beforeAll, describe, expect, it } from "vitest";
import { SignJWT } from "jose";
import { signAccessToken, verifyAccessToken } from "@/lib/auth/jwt";

beforeAll(() => {
  process.env.JWT_SECRET = "test-secret-at-least-32-bytes-long!!";
  process.env.ACCESS_TOKEN_TTL_MIN = "15";
});

describe("access token sign/verify", () => {
  it("round-trips a valid token with no active tenant", async () => {
    const token = await signAccessToken({ userId: "user_1", role: "ADMIN", tenantId: null });
    const claims = await verifyAccessToken(token);
    expect(claims).toEqual({ userId: "user_1", role: "ADMIN", tenantId: null });
  });

  it("round-trips a valid token carrying an active tenant", async () => {
    const token = await signAccessToken({
      userId: "user_1",
      role: "USER",
      tenantId: "workspace_a",
    });
    const claims = await verifyAccessToken(token);
    expect(claims).toEqual({ userId: "user_1", role: "USER", tenantId: "workspace_a" });
  });

  it("rejects a token with a manipulated (non-string, non-null) tenantId claim", async () => {
    const token = await new SignJWT({ role: "USER", tenantId: 12345 })
      .setProtectedHeader({ alg: "HS256" })
      .setSubject("user_1")
      .setIssuedAt()
      .setIssuer("task-board")
      .setAudience("task-board-app")
      .setExpirationTime("15m")
      .sign(new TextEncoder().encode(process.env.JWT_SECRET!));

    await expect(verifyAccessToken(token)).resolves.toBeNull();
  });

  it("rejects a token signed with a different secret (tampered signature)", async () => {
    const token = await new SignJWT({ role: "ADMIN" })
      .setProtectedHeader({ alg: "HS256" })
      .setSubject("user_1")
      .setIssuedAt()
      .setIssuer("task-board")
      .setAudience("task-board-app")
      .setExpirationTime("15m")
      .sign(new TextEncoder().encode("a-completely-different-secret-value"));

    await expect(verifyAccessToken(token)).resolves.toBeNull();
  });

  it("rejects an expired token", async () => {
    const token = await new SignJWT({ role: "ADMIN" })
      .setProtectedHeader({ alg: "HS256" })
      .setSubject("user_1")
      .setIssuedAt()
      .setIssuer("task-board")
      .setAudience("task-board-app")
      .setExpirationTime("-1s")
      .sign(new TextEncoder().encode(process.env.JWT_SECRET!));

    await expect(verifyAccessToken(token)).resolves.toBeNull();
  });

  it("rejects a token with the wrong issuer", async () => {
    const token = await new SignJWT({ role: "ADMIN" })
      .setProtectedHeader({ alg: "HS256" })
      .setSubject("user_1")
      .setIssuedAt()
      .setIssuer("some-other-issuer")
      .setAudience("task-board-app")
      .setExpirationTime("15m")
      .sign(new TextEncoder().encode(process.env.JWT_SECRET!));

    await expect(verifyAccessToken(token)).resolves.toBeNull();
  });

  it("rejects a token with the wrong audience", async () => {
    const token = await new SignJWT({ role: "ADMIN" })
      .setProtectedHeader({ alg: "HS256" })
      .setSubject("user_1")
      .setIssuedAt()
      .setIssuer("task-board")
      .setAudience("some-other-audience")
      .setExpirationTime("15m")
      .sign(new TextEncoder().encode(process.env.JWT_SECRET!));

    await expect(verifyAccessToken(token)).resolves.toBeNull();
  });

  it("rejects a malformed token", async () => {
    await expect(verifyAccessToken("not.a.jwt")).resolves.toBeNull();
  });
});
