# Team Task Board — BLD15N starter (Module 05: Security & Auth)

A Trello-lite team task board built with **Next.js (App Router)**, **Prisma**, and
**SQLite**. It's a fully working app — boards, drag-and-drop cards, light/dark theme,
EN/ES UI — with real **JWT-based authentication**, **workspace multitenancy**, and
**role-based authorization** (`ADMIN`/`MANAGER`/`USER`) with an admin-only **Users**
section for account management.

> **Note:** [`EXERCISE.md`](./EXERCISE.md) and [`VULN_MAP.md`](./VULN_MAP.md)
> describe this repo's *original* state as a security-training starter (no auth, no
> tenancy checks, one missing role check) — kept here as the historical assignment.
> All of it has since been implemented; see below for how auth now works.

## Auth, multitenancy & roles (now implemented)

- **Login** — email + password at `/login`, hashed with bcrypt.
- **JWT sessions** — short-lived access token (15 min) + a rotating, database-backed
  refresh token (30 days), both in `httpOnly`/`Secure`/`SameSite=Lax` cookies. See
  `lib/auth/` and the auth seam in `lib/current-user.ts`.
- **Multitenancy** — `Workspace` is the tenant (shared DB/schema, `workspaceId` as
  the discriminator). Every workspace/board/task route re-verifies the caller's
  `Membership` (and that the tenant is active) on every request — cross-tenant
  requests get `404`, never a peek at what exists elsewhere. A tenant can be
  deactivated (soft, no data loss), which locks out every one of its members
  instantly. See [`docs/multitenancy.md`](./docs/multitenancy.md) for the full
  design.
- **Roles & permissions** — two independent axes: a **global** `User.role`
  (`ADMIN`/`MANAGER`/`USER`, gates `/users` and `/tenants`) and a **per-tenant**
  `Membership.role` (`"owner"`/`"member"`, gates in-workspace actions like board
  deletion). A global admin never gets implicit access to a tenant's boards/tasks —
  only to the cross-tenant admin views. Fixed permission matrix in
  `lib/auth/permissions.ts`.
- **Users section** (`/users`, `ADMIN` only) — create, list, edit, activate/
  deactivate, delete, and assign roles to users, with built-in guardrails against
  removing the last active admin or acting on your own account.
- **Tenants section** (`/tenants`, `ADMIN` only) — create tenants, edit/activate/
  deactivate them, and manage their membership (add/remove/change role), with a
  guardrail against leaving a tenant with zero owners.

Every place this used to be a vulnerability had a `// VULN(...)` comment — each one
is now fixed and the marker removed from the code; [`VULN_MAP.md`](./VULN_MAP.md)
stays as the historical record of what was there and why.

## Stack

- Next.js (App Router, TypeScript), route handlers under `app/api/**`
- Prisma ORM + SQLite (`prisma/dev.db`, gitignored)
- `jose` (JWT sign/verify, Edge-compatible) + `bcryptjs` (password hashing) + `zod`
  (request validation)
- `@dnd-kit` for drag-and-drop
- Tailwind CSS, themed through CSS variables (light/dark/system)
- A small hand-rolled i18n dictionary (`es` default, `en` toggle in the top bar)
- `vitest` for unit tests (`lib/auth/**/__tests__`)

## Running it

```bash
npm install
cp .env.example .env     # then set JWT_SECRET to a random 32+ byte value
npx prisma migrate dev    # creates prisma/dev.db and applies the schema
npm run seed               # wipes and reseeds demo data, prints login credentials
npm run dev                 # http://localhost:3000
npm test                     # applies migrations to a separate prisma/test.db, then runs vitest
```

The dev server needs Node 18.18+ (Next.js requirement).

### Seed data

- **Users:** Ana (`ana@acme.test`, global `ADMIN`), Beto (`beto@acme.test`, `USER`),
  Carla (`carla@globex.test`, `USER`) — all seeded with the same dev password,
  printed by `npm run seed` (default `changeme123`)
- **Workspaces (tenants):** Acme (`slug: acme`), Globex (`slug: globex`) — **nobody
  belongs to both**, both active
- **Memberships:** Ana = owner of Acme · Beto = member of Acme · Carla = owner of Globex
  (this per-tenant role is separate from the global `ADMIN`/`MANAGER`/`USER` role
  used to gate the `/users` and `/tenants` admin sections)
- Each workspace has 2 boards with 3–4 tasks each, mixed statuses, a couple of
  Spanish task titles mixed in

Run `npm run seed` again any time to reset the database and reprint fresh
workspace IDs and the dev password.

## The vulnerability — now fixed

The README used to walk through `curl`-ing another workspace's boards as a
logged-in-as-Ana dev stub, with no session or membership check anywhere. With real
auth in place, the same request now requires a valid session (`401` without one)
and returns `404` if the caller isn't a member of that workspace:

```bash
# Log in as Ana, then try to read Globex's boards — she's Acme-only.
curl -c cookies.txt -X POST http://localhost:3000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"ana@acme.test","password":"changeme123"}'

curl -b cookies.txt http://localhost:3000/api/workspaces/<globex-workspace-id>/boards
# -> {"error":"Not found"} (404)
```

## Project layout

```
app/
  login/                    # public login page
  users/                     # admin-only Users section (ADMIN role required)
  tenants/                    # admin-only Tenants section (ADMIN role required)
  api/
    auth/                     # login / refresh / logout / me / active-tenant
    users/                     # Users admin CRUD (ADMIN only)
    tenants/                    # Tenants (Workspace) admin CRUD + membership (ADMIN only)
    roles/                       # static role list
    workspaces/ boards/ tasks/    # tenancy-checked board data, see VULN_MAP.md
  page.tsx                  # renders the board app for the signed-in user
components/
  users/                    # Users section UI (list, create/edit modal, role chip)
  tenants/                   # Tenants section UI (list, create/edit modal, members modal)
  admin/                      # shared admin-section chrome (TopBar + nav) for Users/Tenants
  ...                          # sidebar, board, columns, cards, modal, theme/lang toggles
lib/
  auth/                     # JWT, password hashing, refresh tokens, permissions,
                              # tenancy/membership checks — the real auth implementation
  current-user.ts          # AUTH SEAM — reads the real session, returns the DB user
  prisma.ts                 # Prisma client singleton
  http.ts                   # client fetch() wrapper with 401 -> refresh -> retry
  i18n/                      # es/en dictionaries + context
  theme.tsx                  # light/dark/system theme provider
prisma/
  schema.prisma              # User (+ auth fields) / RefreshToken / Workspace
                              # (the tenant: slug, isActive) / Membership / Board / Task
  seed.ts                     # reseeds demo data with hashed passwords, roles, slugs
proxy.ts                    # redirects signed-out/unauthorized requests (UX only —
                              # every route/page re-checks auth itself)
docs/
  multitenancy.md            # full multitenancy design doc — read this first if you're
                              # touching tenancy/isolation code
```

## Docs

- [`docs/multitenancy.md`](./docs/multitenancy.md) — multitenancy architecture, data
  model, tenant-resolution flow, JWT claims, global vs. tenant roles, how to create a
  tenant, migrations, seeds, and how the isolation tests work
- [`EXERCISE.md`](./EXERCISE.md) — the staged assignment (AuthN → Multitenancy → AuthZ)
- [`VULN_MAP.md`](./VULN_MAP.md) — every `// VULN(...)` marker, where it lives, and
  what slide concept it maps to
