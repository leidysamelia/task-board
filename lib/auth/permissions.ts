export type Role = "ADMIN" | "MANAGER" | "USER";

export const ROLES: Role[] = ["ADMIN", "MANAGER", "USER"];

export const PERMISSIONS = {
  USERS_VIEW: "users:view",
  USERS_CREATE: "users:create",
  USERS_EDIT: "users:edit",
  USERS_TOGGLE_STATUS: "users:toggle-status",
  USERS_DELETE: "users:delete",
  USERS_ASSIGN_ROLE: "users:assign-role",
} as const;

export type Permission = (typeof PERMISSIONS)[keyof typeof PERMISSIONS];

// Fixed permission matrix per global role — pure RBAC, no per-user overrides.
// To grant MANAGER (or a future role) access to something, add entries here;
// nothing else in the codebase needs to change.
const ROLE_PERMISSIONS: Record<Role, Permission[]> = {
  ADMIN: Object.values(PERMISSIONS),
  MANAGER: [],
  USER: [],
};

export function hasPermission(role: string, permission: Permission): boolean {
  return (ROLE_PERMISSIONS[role as Role] ?? []).includes(permission);
}

export function isValidRole(value: unknown): value is Role {
  return typeof value === "string" && (ROLES as string[]).includes(value);
}
