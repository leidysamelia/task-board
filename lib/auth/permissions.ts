export type Role = "ADMIN" | "MANAGER" | "USER";

export const ROLES: Role[] = ["ADMIN", "MANAGER", "USER"];

export const PERMISSIONS = {
  USERS_VIEW: "users:view",
  USERS_CREATE: "users:create",
  USERS_EDIT: "users:edit",
  USERS_TOGGLE_STATUS: "users:toggle-status",
  USERS_DELETE: "users:delete",
  USERS_ASSIGN_ROLE: "users:assign-role",

  // Global tenant (Workspace) administration — creating/deactivating tenants
  // and managing their membership from *outside* the tenant. This is the
  // "global admin" capability set; it is intentionally separate from a
  // tenant's own owner/member Membership.role, which only ever governs what
  // someone can do *inside* the one workspace they belong to.
  TENANTS_VIEW: "tenants:view",
  TENANTS_CREATE: "tenants:create",
  TENANTS_EDIT: "tenants:edit",
  TENANTS_TOGGLE_STATUS: "tenants:toggle-status",
  TENANTS_MANAGE_MEMBERS: "tenants:manage-members",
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
