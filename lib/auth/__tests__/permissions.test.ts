import { describe, expect, it } from "vitest";
import { hasPermission, isValidRole, PERMISSIONS } from "@/lib/auth/permissions";

describe("hasPermission", () => {
  it("grants ADMIN every users:* permission", () => {
    for (const perm of Object.values(PERMISSIONS)) {
      expect(hasPermission("ADMIN", perm)).toBe(true);
    }
  });

  it("denies MANAGER and USER all users:* permissions today", () => {
    for (const perm of Object.values(PERMISSIONS)) {
      expect(hasPermission("MANAGER", perm)).toBe(false);
      expect(hasPermission("USER", perm)).toBe(false);
    }
  });

  it("denies an unknown/garbage role", () => {
    expect(hasPermission("NOT_A_ROLE", PERMISSIONS.USERS_VIEW)).toBe(false);
  });
});

describe("isValidRole", () => {
  it("accepts ADMIN/MANAGER/USER", () => {
    expect(isValidRole("ADMIN")).toBe(true);
    expect(isValidRole("MANAGER")).toBe(true);
    expect(isValidRole("USER")).toBe(true);
  });

  it("rejects anything else", () => {
    expect(isValidRole("admin")).toBe(false);
    expect(isValidRole("SUPERADMIN")).toBe(false);
    expect(isValidRole(42)).toBe(false);
    expect(isValidRole(undefined)).toBe(false);
  });
});
