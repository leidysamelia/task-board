export type Status = "todo" | "doing" | "done";

// Global system role — kept as a loose string (not a TS union enforced at
// the type level) to match the existing Member.role convention below, since
// the underlying Prisma column is a String (SQLite has no native enum).
// Valid values are validated at the API boundary via `isValidRole()`.
export type AuthUser = {
  id: string;
  name: string;
  email: string;
  role: string;
};

export type AdminUser = {
  id: string;
  name: string;
  email: string;
  role: string;
  isActive: boolean;
  createdAt: string;
};

export type Workspace = {
  id: string;
  name: string;
};

// The tenant, as seen by the global-admin-only /tenants section. `Workspace`
// above is the same underlying model, seen through the member-facing shape.
export type AdminTenant = {
  id: string;
  name: string;
  slug: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  _count: { memberships: number; boards: number };
};

export type TenantMember = {
  userId: string;
  name: string;
  email: string;
  userIsActive: boolean;
  role: string;
  memberSince: string;
};

export type Board = {
  id: string;
  name: string;
  workspaceId: string;
};

export type Member = {
  id: string;
  name: string;
  email: string;
  role: string;
};

export type Task = {
  id: string;
  title: string;
  status: Status;
  boardId: string;
  assigneeId: string | null;
  assignee: { id: string; name: string; email: string } | null;
};

export const STATUSES: Status[] = ["todo", "doing", "done"];
