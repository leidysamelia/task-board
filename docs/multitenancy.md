# Multitenancy

This document describes how tenant isolation works in this codebase, added in
the `feature/multitenancy` branch (built on top of `claude/project-explanation-299b8f`,
which added JWT auth, RBAC, and the `/users` admin section).

## Architecture: shared database, shared schema, `Workspace` is the tenant

This app already had a tenant boundary before this branch — it just wasn't
labeled "tenant." `Workspace` (Acme, Globex in the seed data) is the tenant:
every board and task belongs to exactly one workspace, and nothing is shared
between them. This branch deliberately does **not** introduce a separate
`Tenant` model — doing so would duplicate an identity that already exists and
fragment it across two overlapping concepts. Instead, `Workspace` was hardened
to carry everything a "tenant" needs:

- `slug` — a stable, unique, URL-safe identifier (e.g. `acme`).
- `isActive` — the tenant can be deactivated (soft-disabled) without deleting
  any data. See [Deactivating a tenant](#deactivating-a-tenant).

`workspaceId` **is** the tenant discriminator column. It already existed on
`Board` (and, via `Board`, `Task`); nothing needed to be renamed.

## Data model

```
User ──< Membership >── Workspace (the tenant)
                            │
                            └──< Board ──< Task
```

- **`User`** — a real account (email + password hash). Has a **global**
  `role` (`ADMIN` / `MANAGER` / `USER`) — see [Roles](#global-roles-vs-tenant-roles).
- **`Workspace`** — the tenant. `id`, `name`, `slug` (unique), `isActive`,
  `createdAt`, `updatedAt`.
- **`Membership`** — the (many-to-many) user↔tenant relationship. A user can
  belong to zero, one, or several workspaces. Carries a **per-tenant** `role`
  (`"owner"` | `"member"`) — this is "Option B" from the design brief, and it
  already existed; nothing new was added here.
- **`Board`** / **`Task`** — tenant-scoped data. `Board.workspaceId` is the
  discriminator; `Task` inherits its tenant via `Task.boardId -> Board.workspaceId`
  (there is no direct `Task.workspaceId` column — see
  [Validating cross-entity relationships](#validating-cross-entity-relationships-task--board)
  for why that's still safe).

### Constraints and indexes added in this branch

| Table | Change | Why |
|---|---|---|
| `Workspace` | `slug` unique, `isActive` (default `true`), `updatedAt` | Tenant identity + soft-deactivation switch |
| `Board` | `@@unique([workspaceId, name])` (was: unique on nothing) | A board name only needs to be unique *within* its own tenant |
| `Board` | `@@index([workspaceId])` | Every board query is already filtered by workspace |
| `Membership` | `@@index([workspaceId])` | "list members of workspace X" (already existed as a query) is now indexed |
| `Task` | `@@index([boardId])` | Every task query is already filtered by board |

`User.email` stays **globally** unique (not `@@unique([workspaceId, email])`) —
users are not tenant-scoped rows, `Membership` already expresses the
many-to-many relationship, so one email always means one account, which may
belong to several tenants.

## Global roles vs. tenant roles

There are **two independent axes** — conflating them was explicitly called
out as something to avoid, and the pre-existing design already kept them
separate:

| | Scope | Values | Grants |
|---|---|---|---|
| `User.role` | Global (system-wide) | `ADMIN`, `MANAGER`, `USER` | `/users` and `/tenants` admin sections — see `lib/auth/permissions.ts`. **Never** bypasses a `Membership` check on boards/tasks/workspaces. |
| `Membership.role` | Per-tenant | `"owner"`, `"member"` | Owner-only actions *inside that one workspace* (currently: deleting a board). |

A global `ADMIN` is the "SUPER_ADMIN" from the design brief — they can create
tenants, activate/deactivate them, and add/remove/promote members via
`/api/tenants*`. They **cannot** read or write a tenant's boards/tasks unless
they are *also* a `Membership` of that tenant — the tenancy check in
`lib/auth/tenancy.ts` never looks at `User.role`. This is intentional and is
covered by an automated test (`does not grant a global ADMIN implicit access
to tenant data they aren't a member of`, in
`lib/auth/__tests__/tenancy.integration.test.ts`).

A tenant **owner** (`Membership.role: "owner"`) can only act within their own
workspace; there is no code path that lets them reach another tenant's data
or the global admin endpoints.

## Tenant resolution: how a request's tenant is determined

**Never from the client.** Every workspace-scoped route takes a `workspaceId`
from the URL (e.g. `/api/workspaces/:id/boards`) or derives one from a
`boardId`/`taskId`, and then calls the single centralized check in
`lib/auth/tenancy.ts`:

```ts
getWorkspaceMembership(userId, workspaceId)
// -> the Membership row, or null if it doesn't exist OR the
//    workspace has been deactivated (isActive: false)
```

`getBoardWithMembership` / `getTaskWithMembership` build on this: they load
the board/task, walk to its `workspaceId`, and call the same function — so a
deactivated tenant, or a workspace the caller never joined, produces `null`
in exactly one place, and every route that uses these helpers inherits that
behavior automatically. Routes respond `404` (not `403`) when membership is
null, so a request never reveals whether the resource exists in someone
else's tenant.

This is a **request-scoped, database-verified** check on every single call —
not a value trusted from a header, cookie, or request body.

### Advisory tenant claim in the JWT

The access token JWT does carry a `tenantId` claim now (`lib/auth/jwt.ts`),
but it is **advisory only** — a UX hint for "which workspace was open last,"
never an authorization input:

- Set at login (`resolveDefaultTenantId`: if the user belongs to exactly one
  active workspace, that one; otherwise `null` — ambiguous, no default).
- Carried across `POST /api/auth/refresh` if the user is still an active
  member of it, otherwise recomputed.
- Changeable via `POST /api/auth/active-tenant` — but that endpoint **still
  calls `getWorkspaceMembership`** before honoring the request, so a client
  can never set `tenantId` to a workspace it doesn't belong to.
- Exposed in `GET /api/auth/me` and the login/refresh responses so the
  frontend can use it, but no route ever reads `tenantId` off the JWT to
  decide what data to return — every board/task/workspace route still takes
  the `workspaceId` from the URL and re-verifies membership.

The current UI doesn't need an explicit "switch tenant" control — the sidebar
already lists every workspace a user belongs to side by side (no seeded user
belongs to more than one today) — but the mechanism above exists so that
adding one later is just a frontend affordance around an endpoint that
already exists and is already safe.

## Deactivating a tenant

`PATCH /api/tenants/:id` with `{ "isActive": false }` (global `ADMIN` only,
`tenants:toggle-status` permission) is the **only** way to retire a tenant —
there is deliberately no hard-delete endpoint. The instant `isActive` flips
to `false`, every member (including its own owner) is locked out of every
board/task/member route for that workspace, because they all go through
`getWorkspaceMembership`. Reactivating restores access immediately. Both are
covered by an automated test and were verified manually end-to-end.

## Admin endpoints

Separate from the existing member-facing `/api/workspaces*` (unchanged
behavior: still returns only the caller's own workspaces), all under global
`ADMIN`-only permissions (`tenants:*` in `lib/auth/permissions.ts`):

| Method | Route | Permission | Notes |
|---|---|---|---|
| GET | `/api/tenants` | `tenants:view` | All tenants, with member/board counts |
| POST | `/api/tenants` | `tenants:create` | `{ name, slug }` — `slug` validated, rejected if taken |
| GET | `/api/tenants/:id` | `tenants:view` | |
| PATCH | `/api/tenants/:id` | `tenants:edit` (name) / `tenants:toggle-status` (isActive) | `slug` is immutable |
| GET | `/api/tenants/:id/members` | `tenants:view` | |
| POST | `/api/tenants/:id/members` | `tenants:manage-members` | `{ userId, role }` |
| PATCH | `/api/tenants/:id/members/:userId` | `tenants:manage-members` | Change role; blocked if it would leave the tenant with zero owners |
| DELETE | `/api/tenants/:id/members/:userId` | `tenants:manage-members` | Blocked if removing the last owner |

## Validating cross-entity relationships (Task ↔ Board)

A task can only ever be created under a board that's already been loaded and
membership-checked in the same request (`POST /api/boards/:id/tasks`), and
`assigneeId` is never taken from the request body without also being a member
of that same workspace's user set going forward (existing behavior,
unchanged by this branch). Because `Task` has no independent `workspaceId` —
it can only be reached *through* a `Board`, and a `Board` can only be reached
through a membership-checked `Workspace` — there is no code path that can
produce a task pointing at a different tenant's board than the one it was
created under.

## Creating a new tenant (walkthrough)

1. Log in as a global `ADMIN` (seeded: `ana@acme.test` / `changeme123`).
2. `POST /api/tenants` with `{"name": "Initech", "slug": "initech"}`, or use
   the "+ agregar tenant" button on `/tenants`.
3. Add members: `POST /api/tenants/:id/members` with `{"userId": "...",
   "role": "owner"}` (or via the "Miembros" modal on `/tenants`). A brand-new
   tenant starts with zero members — assign at least one `owner` so it isn't
   immediately stuck at "0 active owners" if you ever try to remove someone.
4. The new tenant's members can now log in and see it in their board sidebar
   like any other workspace.

## Migrations

Two migrations were added, in the safe order the existing data required:

1. `20260723005653_add_workspace_slug_nullable` — adds `Workspace.slug` as
   **nullable** (existing rows can't retroactively have a required column
   with no default).
2. A one-off backfill (`slugify(name)`, deduplicated) filled in `slug` for
   every existing workspace.
3. `20260723005915_harden_workspace_tenant_fields` — makes `slug` required +
   unique, adds `isActive` (defaulted `true` for existing rows, so no data
   loss), adds `updatedAt` (defaulted to `CURRENT_TIMESTAMP` for existing
   rows), and adds the `Board`/`Membership`/`Task` indexes and the
   `Board` `(workspaceId, name)` unique constraint.

No existing row was deleted or modified beyond receiving these new default
values. Run `npx prisma migrate deploy` (or `migrate dev` in local
development) to apply them to a fresh checkout.

## Seeds

`npm run seed` wipes and recreates all data (unchanged behavior — this makes
it idempotent by construction: running it twice always converges to the same
clean state, never duplicates). It now also assigns each workspace its slug
(`acme`, `globex`). No separate "default tenant" migration step was needed
for the seed data itself, since the seed script always creates workspaces
fresh with a slug already set.

## Testing tenant isolation

`lib/auth/__tests__/tenancy.integration.test.ts` runs against a **dedicated**
SQLite database (`prisma/test.db`, gitignored, separate from `prisma/dev.db`)
so it never touches real dev data. Setup:

```bash
npm test   # runs `pretest` (applies migrations to prisma/test.db) then vitest
```

The suite seeds two real tenants (Tenant A, Tenant B) with an owner and a
member each, plus a global `ADMIN` who belongs to neither, and calls the
exact same functions every route handler uses (`getWorkspaceMembership`,
`getBoardWithMembership`, `getTaskWithMembership`, `resolveDefaultTenantId`,
`countActiveOwners`) — no mocking of the tenancy logic itself. It covers:
reading your own tenant's data, being refused another tenant's workspace/
board/task (including a syntactically valid id from the other tenant — the
IDOR case), a global `ADMIN` having *no* implicit tenant access, a
deactivated tenant locking out its own owner immediately (and reactivation
restoring it), and the last-owner-count used to block removing/demoting a
tenant's only owner.

Manual end-to-end verification performed in the browser and via `curl`
against the dev server: tenant CRUD, member add/remove/role-change,
deactivate/reactivate locking out an owner's own workspace boards
mid-session, and the last-owner `409` guard — all as the seeded `ana@acme.test`
global admin.

## New environment variables

None. Multitenancy reuses the existing `JWT_SECRET` /
`ACCESS_TOKEN_TTL_MIN` / `REFRESH_TOKEN_TTL_DAYS` from the auth branch — the
`tenantId` JWT claim didn't require a new secret or TTL.

## Known limitations / things deliberately left out of scope

- **No tenant switcher UI.** The advisory `tenantId` claim and
  `POST /api/auth/active-tenant` endpoint exist, but no frontend control
  calls it yet — today's sidebar already shows every workspace a user
  belongs to at once, so nothing forces a "switch" today. Add a UI control
  when a real multi-tenant-per-user workflow needs it; the backend is ready.
- **No hard delete for tenants.** By design (see the brief's own guidance to
  prefer soft delete) — only `isActive` toggling is exposed. If a genuine
  hard-delete is ever needed, it should cascade explicitly and probably
  require exporting/archiving the tenant's data first; that's out of scope
  here.
- **No background jobs/cron in this app**, so "does a scheduled job keep
  tenant context" doesn't currently apply — noted here only because the
  original brief asked about it. If one is added later, it must resolve its
  own `workspaceId` per unit of work and call `getWorkspaceMembership`/the
  equivalent tenant-scoped query the same way requests do; it must never
  assume a single ambient "current tenant."
- **Global `ADMIN`'s `/users` view is intentionally cross-tenant** (it lists
  every user in the system, not just one tenant's) — this was a deliberate
  decision from the auth branch, documented there, and is unrelated to (and
  does not weaken) the board/task isolation this branch adds.
