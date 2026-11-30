# User Management & Permission Workflow

This document describes the complete admin workflow for creating users, assigning system roles, and granting fine-grained permissions in TOP-DS-IMS. It reflects the current state of the codebase as of the latest implementation.

**Scoped permissions (Option B):** Custom roles can be assigned per workspace and per project. The same role (e.g. "Workspace Manager", "Project Team Lead") is defined once and assigned in multiple workspaces or projects. Permissions are merged: global + workspace + project when resolving access.

For workspace hierarchy (org chart, types, tree, path, and project sharing), see [WORKSPACE_HIERARCHY.md](WORKSPACE_HIERARCHY.md).

---

## Table of Contents

1. [Permission System Architecture](#1-permission-system-architecture)
2. [Authentication & Access Control](#2-authentication--access-control)
3. [Seeded Roles & Permissions](#3-seeded-roles--permissions)
4. [Phase 0 — One-Time Setup (SUPER_ADMIN)](#4-phase-0--one-time-setup-super_admin)
5. [Phase 1 — Create a New User](#5-phase-1--create-a-new-user)
6. [Phase 2 — Assign System Role](#6-phase-2--assign-system-role)
7. [Phase 3 — Assign Custom Roles & Permissions](#7-phase-3--assign-custom-roles--permissions)
8. [Phase 3.5 — Workspace and Project Scoped Role Assignments](#8-phase-35--workspace-and-project-scoped-role-assignments)
9. [Phase 4 — User Status & Access Management](#9-phase-4--user-status--access-management)
10. [Phase 5 — Audit & Review](#10-phase-5--audit--review)
11. [Full Workflow Diagram](#11-full-workflow-diagram)
12. [Permission Enforcement on Resources](#12-permission-enforcement-on-resources)
13. [Complete Endpoint Reference](#13-complete-endpoint-reference)

---

## 1. Permission System Architecture

TOP-DS-IMS uses a **three-layer permission model**. All three layers are now fully active and enforced on API routes.

```
┌─────────────────────────────────────────────────────────────────┐
│  Layer 1 — System Role (RBAC)                                   │
│  User.role: USER | ADMIN | SUPER_ADMIN                          │
│  → Controls access to admin-level API routes via RolesGuard     │
│  → SUPER_ADMIN bypasses all permission checks globally          │
└─────────────────────────────────────────────────────────────────┘
         │
         ▼
┌─────────────────────────────────────────────────────────────────┐
│  Layer 2 — Custom Roles + Permissions (fine-grained RBAC)       │
│  CustomRole → RolePermission → PermissionResource + Action      │
│  → Assigned globally via UserCustomRole                         │
│  → Assigned per-workspace via WorkspaceRoleAssignment           │
│  → Assigned per-project via ProjectCustomRoleAssignment         │
│  → Controls feature-level access (pages, resources, actions)    │
│  → Enforced on GET /projects, GET /tasks, and sub-routes        │
└─────────────────────────────────────────────────────────────────┘
         │
         ▼
┌─────────────────────────────────────────────────────────────────┐
│  Layer 3 — ABAC Policies (attribute-based, JSON rules)          │
│  Policy.target + Policy.conditions evaluated by PolicyEngine    │
│  → Active: overrides RBAC when a matching policy exists         │
│  → DENY policy always wins over ALLOW at equal priority         │
│  → Falls back to RBAC result when no policy covers the route    │
└─────────────────────────────────────────────────────────────────┘
```

### Data Model Relationships

```
User
 ├── role: Role (USER | ADMIN | SUPER_ADMIN)       ← Layer 1
 ├── preferences: UserPreferences                  ← returned in GET /users/me
 ├── UserCustomRole[] ──► CustomRole               ← Layer 2 (global)
 │                            └── RolePermission[]
 │                                  ├── PermissionResource (e.g. project:details)
 │                                  └── PermissionAction  (e.g. read, create)
 ├── workspaceRoleAssignments[] ──► WorkspaceRoleAssignment  ← per-workspace
 │                                     └── customRole, workspace
 ├── projectCustomRoleAssignments[] ──► ProjectCustomRoleAssignment  ← per-project
 │                                         └── customRole, project
 └── Admin (optional)                              ← marks user as admin in Admin table
```

### Key Models

| Model | Purpose |
|---|---|
| `User.role` | System-level role enum: `USER`, `ADMIN`, `SUPER_ADMIN` |
| `Admin` | Marks a user as an admin; has `isSuperAdmin` flag |
| `CustomRole` | Named role with a `custom:` slug prefix. Optional `scopeType`: `global` (UserCustomRole only), `workspace` (assignable per workspace), `project` (assignable per project). Null = assignable in any scope. |
| `PermissionResource` | What is being accessed (e.g. `project:details`, `task:details`, `page:dashboard`). Each resource has a **scope**: `api` (backend guards only), `ui` (frontend only), or `both`. Backend guards use resources with scope `api` or `both`; the API can return only UI-relevant permissions when the client requests `?scope=frontend`. |
| `PermissionAction` | What action is being performed (e.g. `read`, `create`, `update`, `delete`) |
| `RolePermission` | Junction: CustomRole ↔ PermissionResource ↔ PermissionAction |
| `UserCustomRole` | Junction: User ↔ CustomRole (global assignment) |
| `WorkspaceRoleAssignment` | Per-workspace: User + Workspace + CustomRole. One role per user per workspace. |
| `ProjectCustomRoleAssignment` | Per-project: User + Project + CustomRole. Multiple custom roles per user per project allowed. Distinct from lifecycle roles (ProjectRoleAssignment: SCOPE_DEFINER, TASK_LEAD, etc.). |
| `UserPreferences` | User's UI preferences (theme, fontSize, language) |
| `Policy` | ABAC rule with JSON `target` and `conditions` |

### New Services & Guards (added in latest implementation)

| Class | File | Purpose |
|---|---|---|
| `PermissionResolverService` | `src/modules/permission/permission-resolver.service.ts` | Core engine: RBAC check → ABAC override → returns `ResourcePermissions` object |
| `PermissionGuard` | `src/common/guards/permission.guard.ts` | Route guard: reads `@RequirePermission` metadata, calls resolver, throws `403` on deny |
| `@RequirePermission(meta)` | `src/common/decorators/require-permission.decorator.ts` | Decorator attaching `{ resource, action, resourceIdParam? }` to a route handler |

---

## 2. Authentication & Access Control

### Guards

| Guard | Decorator | Behaviour |
|---|---|---|
| `BetterAuthGuard` | (global) | Validates JWT bearer token or session cookie on every request. Populates `request.user` with `{ id, name, email, role, ... }` |
| `RolesGuard` | `@UseGuards(RolesGuard)` + `@Roles(...)` | Checks `user.role` against required roles. `SUPER_ADMIN` bypasses all role checks |
| `PermissionGuard` | `@UseGuards(PermissionGuard)` + `@RequirePermission(...)` | **NEW** — Checks fine-grained RBAC + ABAC for a specific resource + action. Throws `403` if denied |
| `AbacGuard` | `@UseGuards(AbacGuard)` + `@CheckPolicy(...)` | Lower-level ABAC guard; available for custom policy wiring on individual routes |

### Role Hierarchy

```
SUPER_ADMIN  ──► bypasses ALL permission checks (RolesGuard, PermissionGuard, ABAC)
    │
ADMIN        ──► can manage users, roles, permissions (except SUPER_ADMIN assignment)
    │
USER         ──► standard authenticated user; access determined by custom roles
```

### How `role` Reaches the Guards

`AuthUserLoaderService.getAuthUserById()` selects `role` from the database and includes it in the `request.user` object. This means both `RolesGuard` and `PermissionGuard` correctly read the role for **both** session-based and JWT-authenticated requests.

### Permission Resolution Logic (`PermissionResolverService.checkAccess`)

```
1. Is user SUPER_ADMIN?
   └── YES → return true immediately

2. Merge RBAC actions from all applicable scopes:
   - UserCustomRole → CustomRole → RolePermission (global)
   - WorkspaceRoleAssignment (if workspaceId in context) → CustomRole → RolePermission
   - ProjectCustomRoleAssignment (if projectId in context) → CustomRole → RolePermission

3. Load user's group IDs (UserGroup)

4. Does PolicyEngine have any policies for (resource, action)?
   ├── YES → evaluate ABAC context → return ABAC result (DENY wins)
   └── NO  → check RBAC: does merged role set grant (resource, action)?
              └── return true/false
```

For project and task routes, `PermissionGuard` resolves `workspaceId` and `projectId` from the resource (e.g. loads project to get workspaceId) and passes them into the resolver so scoped permissions are merged.

---

## 3. Seeded Roles & Permissions

The following are created automatically at startup by `prisma/seed/permissions.seed.ts`:

### Permission Resources (selected)

| Category | Slug | Description |
|---|---|---|
| `system` | `system:users` | User management |
| `system` | `system:roles` | Role & permission management |
| `feature` | `workspace:projects` | Projects within a workspace |
| `feature` | `project:details` | Project details — **guarded on GET /projects** |
| `feature` | `project:tasks` | Tasks within a project |
| `feature` | `project:reports` | Project reports — **guarded on GET /projects/:id/reports** |
| `feature` | `project:budget` | Project budget |
| `feature` | `project:kanban` | Kanban board |
| `feature` | `task:details` | Task details — **guarded on GET /tasks** |
| `feature` | `task:comments` | Task comments — **guarded on GET /tasks/:id/comments** |
| `feature` | `task:timeslots` | Time slots on tasks — **guarded on GET /tasks/:id/time-slots** |
| `page` | `page:dashboard` | Dashboard page |
| `page` | `page:admin` | Admin panel page |
| `page` | `page:reports` | Reports page |

### Permission Actions

`create`, `read`, `update`, `delete`, `list`, `export`, `import`, `approve`, `reject`, `assign`, `comment`, `download`, `upload`, `share`, `archive`

### System Custom Roles

| Slug | Name | Scope Type | Description |
|---|---|---|---|
| `custom:super-admin` | Super Administrator | global | Full access to all resources and actions |
| `custom:admin` | Administrator | global | Workspace-level admin |
| `custom:project-manager` | Project Manager | global | Manages projects, tasks, teams, budgets |
| `custom:team-member` | Team Member | global | Standard contributor on assigned tasks |
| `custom:viewer` | Viewer | global | Read-only access |
| `custom:workspace-manager` | Workspace Manager | workspace | Assignable per workspace — can add projects, manage teams in that workspace |
| `custom:workspace-member` | Workspace Member | workspace | Assignable per workspace — standard access within workspace |
| `custom:project-team-lead` | Project Team Lead | project | Assignable per project — can add tasks, assign in that project |
| `custom:project-contributor` | Project Contributor | project | Assignable per project — contributes to tasks in that project |

### Demo Users (non-production only, password: `Demo@12345`)

| Email | System Role | Custom Role |
|---|---|---|
| `admin@top-ds-ims.local` | `ADMIN` | `custom:admin` |
| `pm@top-ds-ims.local` | `USER` | `custom:project-manager` |
| `dev1@top-ds-ims.local` | `USER` | `custom:team-member` |
| `dev2@top-ds-ims.local` | `USER` | `custom:team-member` |
| `viewer@top-ds-ims.local` | `USER` | `custom:viewer` |

---

## 4. Phase 0 — One-Time Setup (SUPER_ADMIN)

Before creating users, the permission catalog must be in place. Resources, actions, and the five system roles are seeded automatically. This phase covers managing them via the UI when custom roles are needed.

### Step 0a — View available permission resources

```
GET /permissions/resources
Authorization: Bearer <token>
```

Returns all `PermissionResource` records, grouped by category.

### Step 0b — View available permission actions

```
GET /permissions/actions
Authorization: Bearer <token>
```

Returns all `PermissionAction` records (e.g. `read`, `create`, `update`, `delete`).

### Step 0c — View existing custom roles

```
GET /permissions/roles
Authorization: Bearer <token>
```

Returns all `CustomRole` records including their assigned `RolePermission` entries (resource + action pairs).

### Step 0d — Create a new custom role

```
POST /permissions/roles
Authorization: Bearer <token>  (requires ADMIN or SUPER_ADMIN)
Content-Type: application/json

{
  "slug": "custom:contractor",
  "name": "Contractor",
  "description": "External contractor with limited access"
}
```

- `slug` must start with `"custom:"`
- `isSystem` defaults to `false`

### Step 0e — Assign permissions to the custom role

Repeat for each resource + action pair the role should have:

```
POST /permissions/roles/:roleId/permissions
Authorization: Bearer <token>  (requires ADMIN or SUPER_ADMIN)
Content-Type: application/json

{
  "permissionResourceId": "<uuid of PermissionResource>",
  "permissionActionId": "<uuid of PermissionAction>"
}
```

This creates a `RolePermission` record. The operation is idempotent — duplicate assignments are silently ignored.

### Step 0f — Remove a permission from a role (if needed)

```
DELETE /permissions/roles/:roleId/permissions/:permissionId
Authorization: Bearer <token>  (requires ADMIN or SUPER_ADMIN)
```

`permissionId` is the UUID of the `RolePermission` record (not the resource or action UUID).

---

## 5. Phase 1 — Create a New User

### Step 1 — Admin creates the user

```
POST /admins/users
Authorization: Bearer <token>  (requires ADMIN or SUPER_ADMIN)
Content-Type: application/json

{
  "name": "Jane Doe",
  "email": "jane@example.com",
  "password": "SecurePass@123",
  "role": "USER",
  "verifyEmail": true
}
```

**Field notes:**

| Field | Required | Notes |
|---|---|---|
| `name` | Yes | Full display name |
| `email` | Yes | Must be unique |
| `password` | Yes | Minimum 8 characters |
| `role` | No | Defaults to `USER`. Only `SUPER_ADMIN` can set `SUPER_ADMIN` |
| `verifyEmail` | No | `true` = skip email verification flow, mark as verified immediately |

**Response:**

```json
{
  "user": {
    "id": "uuid",
    "referenceId": "SYN-USR-00042",
    "name": "Jane Doe",
    "email": "jane@example.com",
    "role": "USER",
    "isEmailVerified": true,
    "status": "ACTIVE"
  }
}
```

The `referenceId` is auto-generated in the format `SYN-USR-XXXXX`.

### Step 2 — Optionally promote user to Admin (creates Admin record)

If the user should have admin-level API access, create an `Admin` record for them:

```
POST /admins
Authorization: Bearer <token>  (requires ADMIN or SUPER_ADMIN)
Content-Type: application/json

{
  "userId": "<user-uuid>",
  "isSuperAdmin": false
}
```

This creates an `Admin` row linked to the user. Combined with updating `User.role` to `ADMIN` (Step 3), this gives the user full admin API access.

---

## 6. Phase 2 — Assign System Role

If the system role was not set at creation time, or needs to be changed:

### Step 3 — Update system role

```
PATCH /admins/users/:id/role
Authorization: Bearer <token>  (requires ADMIN or SUPER_ADMIN)
Content-Type: application/json

{
  "role": "ADMIN"
}
```

**Valid values:** `USER`, `ADMIN`, `SUPER_ADMIN`

**Constraints:**
- Only `SUPER_ADMIN` can assign the `SUPER_ADMIN` role
- `ADMIN` can assign `USER` or `ADMIN`

**Response:**

```json
{
  "id": "uuid",
  "email": "jane@example.com",
  "name": "Jane Doe",
  "role": "ADMIN",
  "updatedAt": "2026-03-02T15:00:00.000Z"
}
```

---

## 7. Phase 3 — Assign Custom Roles & Permissions

Custom roles define what features and pages a user can access within the application. Once assigned, `PermissionGuard` will enforce these on every guarded GET route automatically.

### Step 4a — Assign a single custom role to the user

```
POST /permissions/roles/:roleId/assign
Authorization: Bearer <token>  (requires ADMIN or SUPER_ADMIN)
Content-Type: application/json

{
  "userId": "<user-uuid>"
}
```

Creates a `UserCustomRole` record. Idempotent — assigning the same role twice is safe.

### Step 4b — Bulk-assign multiple custom roles at once

```
POST /admins/users/:id/roles
Authorization: Bearer <token>  (requires ADMIN or SUPER_ADMIN)
Content-Type: application/json

{
  "customRoleIds": ["<roleId-1>", "<roleId-2>"]
}
```

Assigns all listed custom roles to the user in a single request. Each assignment is an idempotent upsert — existing assignments are preserved.

**Response:**

```json
{
  "userId": "uuid",
  "assigned": 2
}
```

### Step 5 — Verify user's assigned roles

```
GET /users/:id/roles
Authorization: Bearer <token>
```

Returns all custom roles currently assigned to the user, including their permissions.

### Step 6 — List all users with a specific custom role

```
GET /permissions/roles/:id/users
Authorization: Bearer <token>  (requires ADMIN or SUPER_ADMIN)
```

Returns all users who have been assigned the given custom role. Useful for auditing role membership.

### Step 7 — Revoke a custom role from a user

```
DELETE /permissions/roles/:roleId/assign/:userId
Authorization: Bearer <token>  (requires ADMIN or SUPER_ADMIN)
```

Removes the `UserCustomRole` record. Returns `204 No Content`.

---

## 8. Phase 3.5 — Workspace and Project Scoped Role Assignments

Custom roles can be assigned **per workspace** and **per project** (Option B — scoped role assignment). The same CustomRole (e.g. "Workspace Manager") is defined once and assigned in multiple workspaces or projects. Use cases: "User A is workspace manager in Workspace W" (can add project, manage teams there); "User B is team leader in Project P" (can add task, assign there).

**Constants:** CustomRole definitions and their RolePermission sets. **Variables:** User, Workspace, Project.

### Workspace role assignments

**List role assignments:**
```
GET /workspaces/:id/role-assignments
Authorization: Bearer <token>
```

Returns array of `{ user, customRole }` assignments for the workspace.

**Assign or update role:**
```
POST /workspaces/:id/role-assignments
Authorization: Bearer <token>
Content-Type: application/json

{
  "userId": "<user-uuid>",
  "customRoleId": "<custom-role-uuid>"
}
```

One role per user per workspace. Use CustomRoles with `scopeType: workspace` (e.g. `custom:workspace-manager`, `custom:workspace-member`). Get CustomRole IDs from `GET /permissions/roles`.

**Remove role:**
```
DELETE /workspaces/:id/role-assignments/:userId
Authorization: Bearer <token>
```

**Get merged permissions in workspace:**
```
GET /workspaces/:id/me/permissions
GET /workspaces/:id/me/permissions?scope=frontend
Authorization: Bearer <token>
```

Returns effective permissions (global + workspace role) for the current user in that workspace.

### Project custom role assignments

**List custom role assignments:**
```
GET /projects/:id/custom-role-assignments
Authorization: Bearer <token>
```

Returns array of `{ id, user, customRole }`. Distinct from lifecycle roles at `GET /projects/:id/roles` (SCOPE_DEFINER, TASK_LEAD, etc.).

**Assign custom role:**
```
POST /projects/:id/custom-role-assignments
Authorization: Bearer <token>
Content-Type: application/json

{
  "userId": "<user-uuid>",
  "customRoleId": "<custom-role-uuid>"
}
```

Use CustomRoles with `scopeType: project` (e.g. `custom:project-team-lead`, `custom:project-contributor`).

**Remove custom role:**
```
DELETE /projects/:id/custom-role-assignments/:assignmentId
Authorization: Bearer <token>
```

`assignmentId` is the UUID of the `ProjectCustomRoleAssignment` record (returned from List or Assign).

**Get merged permissions in project:**
```
GET /projects/:id/me/permissions
GET /projects/:id/me/permissions?scope=frontend
Authorization: Bearer <token>
```

Returns effective permissions (global + workspace + project role) for the current user in that project.

---

## 9. Phase 4 — User Status & Access Management

### Step 8 — Update user status

```
PATCH /admins/users/:id/status
Authorization: Bearer <token>  (requires ADMIN or SUPER_ADMIN)
Content-Type: application/json

{
  "status": "SUSPENDED",
  "availabilityStatus": "OFFLINE",
  "availabilityNote": "Account suspended pending review"
}
```

**Status values:** `ACTIVE`, `INACTIVE`, `SUSPENDED`, `BANNED`

**Availability status values:** `ACTIVE`, `IN_FIELD`, `IN_MEETING`, `OUT_OF_OFFICE`, `OFFLINE`

### Step 9 — Manually verify a user's email

```
PATCH /admins/users/:id/verify-email
Authorization: Bearer <token>  (requires ADMIN or SUPER_ADMIN)
```

Marks `isEmailVerified: true` without sending a verification email. Useful when the admin creates accounts on behalf of users.

### Step 10 — Soft-delete a user

```
DELETE /admins/users/:id
Authorization: Bearer <token>  (requires ADMIN or SUPER_ADMIN)
```

Sets `deletedAt` timestamp. The user is excluded from all normal queries but the record is preserved.

### Step 11 — Restore a soft-deleted user

```
PATCH /admins/users/:id/restore
Authorization: Bearer <token>  (requires ADMIN or SUPER_ADMIN)
```

Clears `deletedAt`, making the user active again.

---

## 10. Phase 5 — Audit & Review

### Step 12 — View user audit logs

```
GET /admins/users/:id/audit-logs
Authorization: Bearer <token>  (requires ADMIN or SUPER_ADMIN)
```

Returns the last 100 `AuditLog` entries for the user, ordered by most recent. Each entry includes:

| Field | Description |
|---|---|
| `action` | `AuditActionType` enum (e.g. `LOGIN`, `UPDATE`, `SUSPEND`) |
| `actorUserId` | Who performed the action |
| `entityType` | What was affected |
| `entityId` | ID of the affected record |
| `message` | Human-readable description |
| `ip` | IP address of the request |
| `metadata` | Additional context (JSON) |
| `createdAt` | Timestamp |

---

## 11. Full Workflow Diagram

```
Admin logs in
POST /auth/login
        │
        ▼
┌─────────────────────────────────────────────────────────┐
│  PHASE 0 — One-Time Setup (done once, not per user)     │
│                                                         │
│  GET  /permissions/resources   ← view available         │
│  GET  /permissions/actions     ← view available         │
│  GET  /permissions/roles       ← view existing roles    │
│                                                         │
│  POST /permissions/roles       ← create custom role     │
│  POST /permissions/roles/:id/permissions                │
│                       ← assign resource+action to role  │
└─────────────────────────────────────────────────────────┘
        │
        ▼
┌─────────────────────────────────────────────────────────┐
│  PHASE 1 — Create User                                  │
│                                                         │
│  POST /admins/users                                     │
│    { name, email, password, role?, verifyEmail? }       │
│                                                         │
│  ┌──────────────────────────────────────────────────┐   │
│  │ Promote to Admin?                                │   │
│  │  Yes → POST /admins { userId, isSuperAdmin }     │   │
│  └──────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────┘
        │
        ▼
┌─────────────────────────────────────────────────────────┐
│  PHASE 2 — Assign System Role (if not set at creation)  │
│                                                         │
│  PATCH /admins/users/:id/role  { role: "ADMIN" }        │
└─────────────────────────────────────────────────────────┘
        │
        ▼
┌─────────────────────────────────────────────────────────┐
│  PHASE 3 — Assign Custom Roles                          │
│                                                         │
│  POST /admins/users/:id/roles                           │
│    { customRoleIds: ["id1", "id2"] }  ← bulk assign     │
│                                                         │
│  OR per-role:                                           │
│  POST /permissions/roles/:roleId/assign { userId }      │
│                                                         │
│  Verify: GET /users/:id/roles                           │
│  Audit members: GET /permissions/roles/:id/users        │
└─────────────────────────────────────────────────────────┘
        │
        ▼
┌─────────────────────────────────────────────────────────┐
│  PHASE 3.5 — Workspace & Project Scoped Roles (optional)│
│                                                         │
│  Workspace: POST /workspaces/:id/role-assignments       │
│  Project:   POST /projects/:id/custom-role-assignments  │
│  Permissions in context:                                │
│    GET /workspaces/:id/me/permissions                   │
│    GET /projects/:id/me/permissions                     │
└─────────────────────────────────────────────────────────┘
        │
        ▼
┌─────────────────────────────────────────────────────────┐
│  PHASE 4 — Status & Access Management                   │
│                                                         │
│  PATCH /admins/users/:id/status    ← set status         │
│  PATCH /admins/users/:id/verify-email                   │
│  DELETE /admins/users/:id          ← soft delete        │
│  PATCH  /admins/users/:id/restore  ← restore            │
└─────────────────────────────────────────────────────────┘
        │
        ▼
┌─────────────────────────────────────────────────────────┐
│  PHASE 5 — Audit                                        │
│                                                         │
│  GET /admins/users/:id/audit-logs                       │
└─────────────────────────────────────────────────────────┘
```

---

## 12. Permission Enforcement on Resources

This section describes how `PermissionGuard` enforces access on resource endpoints and how the `permissions` object is returned to the frontend.

### How it works

Every guarded GET route runs through this pipeline:

```
Incoming GET Request
        │
        ▼
BetterAuthGuard (global)
  → validates JWT / session
  → populates request.user { id, role, ... }
        │
        ▼
PermissionGuard
  → reads @RequirePermission({ resource, action, resourceIdParam? })
  → for project/task resources: resolves workspaceId and projectId from DB (project.workspaceId, task.projectId)
  → calls PermissionResolverService.checkAccess(userId, userRole, resource, action, { id, workspaceId?, projectId? })
        │
        ├── SUPER_ADMIN? → pass immediately
        │
        ├── ABAC policies exist for (resource, action)?
        │     └── YES → evaluate PolicyEngine → DENY throws 403 / ALLOW passes
        │
        └── NO ABAC → check RBAC (UserCustomRole → RolePermission)
              ├── granted → pass
              └── not granted → throw 403 ForbiddenException
        │
        ▼
Controller handler executes
  → GET /projects/:id and GET /tasks/:id also call
    PermissionResolverService.buildPermissionsObject(userId, userRole, resource)
  → appends { permissions } to the response body
```

### `GET /projects/:id` — enriched response

```json
{
  "id": "uuid",
  "name": "Alpha Project",
  "status": "IN_PROGRESS",
  "permissions": {
    "canRead": true,
    "canCreate": false,
    "canUpdate": true,
    "canDelete": false,
    "canList": true,
    "canComment": true,
    "canApprove": false,
    "canReject": false,
    "canAssign": true,
    "canDownload": false,
    "canUpload": false,
    "canArchive": false,
    "canExport": false,
    "canShare": false
  }
}
```

Only actions that are seeded for the `project:details` resource appear in the object. The frontend can use these flags to show/hide action buttons without making additional API calls.

### `GET /tasks/:id` — enriched response

Same shape as above, built from the `task:details` resource permissions.

### Guarded project routes

| Endpoint | Resource slug | Action |
|---|---|---|
| `GET /projects` | `project:details` | `read` |
| `GET /projects/:id` | `project:details` | `read` |
| `GET /projects/:id/members` | `project:details` | `read` |
| `GET /projects/:id/roles` | `project:details` | `read` |
| `GET /projects/:id/versions` | `project:details` | `read` |
| `GET /projects/:id/activity` | `project:details` | `read` |
| `GET /projects/:id/reports` | `project:reports` | `read` |
| `GET /projects/:id/reports/:reportId` | `project:reports` | `read` |
| `GET /projects/:id/reports/:reportId/entries` | `project:reports` | `read` |

### Guarded task routes

| Endpoint | Resource slug | Action |
|---|---|---|
| `GET /tasks` | `task:details` | `read` |
| `GET /tasks/:id` | `task:details` | `read` |
| `GET /tasks/:id/subtasks` | `task:details` | `read` |
| `GET /tasks/:id/versions` | `task:details` | `read` |
| `GET /tasks/:id/comments` | `task:comments` | `read` |
| `GET /tasks/:id/time-slots` | `task:timeslots` | `read` |

### `GET /users/me` — enriched response

The `/users/me` endpoint now returns the full user profile including preferences and all assigned custom roles with their permissions:

```json
{
  "id": "uuid",
  "name": "Jane Doe",
  "email": "jane@example.com",
  "role": "USER",
  "preferences": {
    "theme": "light",
    "fontSize": 14,
    "language": "en"
  },
  "customRoles": [
    {
      "customRole": {
        "slug": "custom:project-manager",
        "name": "Project Manager",
        "permissions": [
          {
            "permissionResource": { "slug": "project:details", "name": "Project Details" },
            "permissionAction": { "slug": "read", "name": "Read" }
          },
          {
            "permissionResource": { "slug": "task:details", "name": "Task Details" },
            "permissionAction": { "slug": "create", "name": "Create" }
          }
        ]
      }
    }
  ]
}
```

### `GET /users/me/permissions` — effective permissions query

Returns the full permissions map for all resources the user has access to via their custom roles.

**Query parameters:**

| Parameter | Values | Description |
|---|---|---|
| `resource` | Permission resource slug (e.g. `project:details`) | Limit the response to a single resource. |
| `scope` | `frontend` \| `all` (default) | When `frontend`, the API returns only resources with scope `ui` or `both` (UI-relevant permissions). Use this from the frontend so it receives only page/component and shared resources, not API-only ones. When `all` or omitted, all resources the user has are returned. |

**Query all resources:**

```
GET /users/me/permissions
Authorization: Bearer <token>
```

**Response:**

```json
[
  {
    "resource": "project:details",
    "permissions": {
      "canRead": true,
      "canCreate": true,
      "canUpdate": true,
      "canDelete": false,
      "canList": true,
      "canComment": true,
      "canApprove": false,
      "canReject": false,
      "canAssign": true,
      "canDownload": false,
      "canUpload": false,
      "canArchive": false,
      "canExport": false,
      "canShare": false
    }
  },
  {
    "resource": "task:details",
    "permissions": { "canRead": true, "canCreate": true, "canUpdate": true, "canDelete": false, "canList": true, ... }
  }
]
```

**Query a specific resource:**

```
GET /users/me/permissions?resource=project:details
Authorization: Bearer <token>
```

**Query frontend-only permissions (recommended for the UI):**

```
GET /users/me/permissions?scope=frontend
Authorization: Bearer <token>
```

Returns only resources with scope `ui` or `both` (e.g. `page:dashboard`, `page:admin`, `project:details`, `task:details`). API-only resources are excluded so the frontend receives a smaller, UI-relevant list.

**Scoped permissions (workspace and project context):**

When the user is viewing a workspace or project, call the scoped endpoints to get merged permissions (global + workspace and/or project role):

```
GET /workspaces/:workspaceId/me/permissions?scope=frontend   — in workspace context
GET /projects/:projectId/me/permissions?scope=frontend       — in project context
```

These merge global custom roles, workspace role assignments, and (for projects) project custom role assignments.

**Response (single resource):**

```json
[
  {
    "resource": "project:details",
    "permissions": { "canRead": true, "canCreate": true, ... }
  }
]
```

---

## 13. Complete Endpoint Reference

### Auth

| Method | Endpoint | Guard | Description |
|---|---|---|---|
| `POST` | `/auth/register` | Public | Self-register a new user |
| `POST` | `/auth/login` | Public | Sign in, returns `accessToken` + `refreshToken` |
| `POST` | `/auth/logout` | Public | Sign out current session |
| `POST` | `/auth/refresh` | Public | Exchange refresh token for new access token |
| `GET` | `/auth/session` | Public | Get current session from bearer token |

### Admin — User Management (`/admins/users`)

All endpoints require `ADMIN` or `SUPER_ADMIN`.

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/admins/users` | List all non-deleted users |
| `GET` | `/admins/users/:id` | Get user by ID |
| `POST` | `/admins/users` | Create new user |
| `PATCH` | `/admins/users/:id` | Update user profile fields |
| `DELETE` | `/admins/users/:id` | Soft-delete user |
| `PATCH` | `/admins/users/:id/restore` | Restore soft-deleted user |
| `PATCH` | `/admins/users/:id/verify-email` | Manually verify email |
| `PATCH` | `/admins/users/:id/status` | Update status / availability |
| `PATCH` | `/admins/users/:id/role` | Change system role |
| `POST` | `/admins/users/:id/roles` | Bulk-assign custom roles |
| `GET` | `/admins/users/:id/audit-logs` | Get audit log history |

### Admin — Admin Records (`/admins`)

All endpoints require `ADMIN` or `SUPER_ADMIN`.

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/admins` | List all Admin records |
| `GET` | `/admins/:id` | Get Admin record by ID |
| `POST` | `/admins` | Promote user to admin (create Admin record) |
| `PATCH` | `/admins/:id` | Update `isSuperAdmin` flag |
| `DELETE` | `/admins/:id` | Remove Admin record (demote) |

### Permissions (`/permissions`)

Read endpoints require authentication only. Write/delete endpoints require `ADMIN` or `SUPER_ADMIN`.

| Method | Endpoint | Guard | Description |
|---|---|---|---|
| `GET` | `/permissions/resources` | Auth | List all permission resources |
| `GET` | `/permissions/actions` | Auth | List all permission actions |
| `GET` | `/permissions/roles` | Auth | List all custom roles with permissions |
| `GET` | `/permissions/roles/:id` | Auth | Get custom role by ID |
| `GET` | `/permissions/roles/:id/users` | ADMIN/SA | List users assigned to a role |
| `POST` | `/permissions/roles` | ADMIN/SA | Create custom role |
| `PATCH` | `/permissions/roles/:id` | ADMIN/SA | Update custom role |
| `DELETE` | `/permissions/roles/:id` | ADMIN/SA | Delete custom role |
| `POST` | `/permissions/roles/:id/permissions` | ADMIN/SA | Assign resource+action to role |
| `DELETE` | `/permissions/roles/:roleId/permissions/:permissionId` | ADMIN/SA | Remove permission from role |
| `POST` | `/permissions/roles/:id/assign` | ADMIN/SA | Assign custom role to a user |
| `DELETE` | `/permissions/roles/:id/assign/:userId` | ADMIN/SA | Revoke custom role from user |
| `GET` | `/permissions/policies` | Auth | List all ABAC policies |
| `GET` | `/permissions/policies/:id` | Auth | Get policy by ID |
| `GET` | `/permissions/policies/:id/versions` | Auth | Get policy version history |
| `POST` | `/permissions/policies` | ADMIN/SA | Create ABAC policy |
| `PATCH` | `/permissions/policies/:id` | ADMIN/SA | Update ABAC policy |
| `DELETE` | `/permissions/policies/:id` | ADMIN/SA | Delete ABAC policy |

### Users (`/users`)

All endpoints require authentication.

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/users` | List all non-deleted users |
| `GET` | `/users/me` | **Get own profile with preferences and custom roles** |
| `GET` | `/users/me/permissions` | **Get effective permissions for all resources** |
| `GET` | `/users/me/permissions?resource=<slug>` | **Get effective permissions for a specific resource** |
| `GET` | `/users/me/permissions?scope=frontend` | **Get only UI-relevant permissions (scope ui or both)** |
| `PATCH` | `/users/me/fcm-token` | Register or update FCM push notification token |
| `GET` | `/users/:id` | Get user by ID |
| `PATCH` | `/users/:id` | Update profile |
| `DELETE` | `/users/:id` | Soft-delete |
| `PATCH` | `/users/:id/status` | Update status |
| `GET` | `/users/:id/roles` | Get user's assigned custom roles |
| `GET` | `/users/:id/groups` | Get user's groups |
| `GET` | `/users/:id/preferences` | Get preferences |
| `PATCH` | `/users/:id/preferences` | Update preferences |
| `GET` | `/users/:id/address` | Get address |
| `PATCH` | `/users/:id/address` | Update address |
| `GET` | `/users/:id/security` | Get 2FA settings |
| `POST` | `/users/:id/security/enable-2fa` | Enable 2FA |
| `POST` | `/users/:id/security/disable-2fa` | Disable 2FA |
| `POST` | `/users/:id/security/verify-2fa` | Verify 2FA code |
| `GET` | `/users/:id/security/backup-codes` | List backup codes |
| `GET` | `/users/:id/audit-logs` | Get audit logs |

### Workspaces (`/workspaces`) — Role assignments & scoped permissions

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/workspaces/:id/me/permissions` | Get merged (global + workspace) permissions for current user |
| `GET` | `/workspaces/:id/me/permissions?scope=frontend` | UI-only permissions in workspace context |
| `GET` | `/workspaces/:id/role-assignments` | List workspace role assignments (user + customRole) |
| `POST` | `/workspaces/:id/role-assignments` | Assign or update role for a user in workspace. Body: `{ userId, customRoleId }` |
| `DELETE` | `/workspaces/:id/role-assignments/:userId` | Remove workspace role assignment |

### Projects (`/projects`) — Permission-guarded GET routes & custom role assignments

All GET routes require the user to have `read` permission on the relevant resource. Returns `403 Forbidden` if denied.

| Method | Endpoint | Guard | Resource | Description |
|---|---|---|---|---|
| `GET` | `/projects` | PermissionGuard | `project:details / read` | List projects |
| `GET` | `/projects/:id` | PermissionGuard | `project:details / read` | Get project + `permissions` object |
| `GET` | `/projects/:id/members` | PermissionGuard | `project:details / read` | List project members |
| `GET` | `/projects/:id/roles` | PermissionGuard | `project:details / read` | List role assignments |
| `GET` | `/projects/:id/versions` | PermissionGuard | `project:details / read` | List version history |
| `GET` | `/projects/:id/activity` | PermissionGuard | `project:details / read` | List activity log |
| `GET` | `/projects/:id/reports` | PermissionGuard | `project:reports / read` | List reports |
| `GET` | `/projects/:id/reports/:reportId` | PermissionGuard | `project:reports / read` | Get report with entries |
| `GET` | `/projects/:id/reports/:reportId/entries` | PermissionGuard | `project:reports / read` | List report entries |
| `GET` | `/projects/:id/me/permissions` | — | — | Get merged (global + workspace + project) permissions |
| `GET` | `/projects/:id/me/permissions?scope=frontend` | — | — | UI-only permissions in project context |
| `GET` | `/projects/:id/custom-role-assignments` | PermissionGuard | `project:details / read` | List custom role assignments (permission-bearing) |
| `POST` | `/projects/:id/custom-role-assignments` | Auth only | — | Assign custom role. Body: `{ userId, customRoleId }` |
| `DELETE` | `/projects/:id/custom-role-assignments/:assignmentId` | Auth only | — | Remove custom role assignment |
| `POST` | `/projects` | Auth only | — | Create project |
| `PATCH` | `/projects/:id` | Auth only | — | Update project |
| `DELETE` | `/projects/:id` | Auth only | — | Soft-delete project |

### Tasks (`/tasks`) — Permission-guarded GET routes

All GET routes require the user to have `read` permission on the relevant resource. Returns `403 Forbidden` if denied.

| Method | Endpoint | Guard | Resource | Description |
|---|---|---|---|---|
| `GET` | `/tasks` | PermissionGuard | `task:details / read` | List tasks |
| `GET` | `/tasks/:id` | PermissionGuard | `task:details / read` | Get task + `permissions` object |
| `GET` | `/tasks/:id/subtasks` | PermissionGuard | `task:details / read` | List subtasks |
| `GET` | `/tasks/:id/versions` | PermissionGuard | `task:details / read` | List version history |
| `GET` | `/tasks/:id/comments` | PermissionGuard | `task:comments / read` | List comments |
| `GET` | `/tasks/:id/time-slots` | PermissionGuard | `task:timeslots / read` | List time slots |
| `POST` | `/tasks` | Auth only | — | Create task |
| `PATCH` | `/tasks/:id` | Auth only | — | Update task |
| `DELETE` | `/tasks/:id` | Auth only | — | Soft-delete task |

---

## Notes on the ABAC Layer

The `Policy` model and `PolicyEngineService` are fully implemented and now integrated into `PermissionResolverService`. When ABAC policies exist for a given resource + action pair, they take precedence over RBAC:

1. Policies are loaded into memory at startup, keyed by `resource:action`
2. `PermissionResolverService.checkAccess` checks for matching policies before falling back to RBAC
3. Evaluation order: user-specific → group → role → general; priority-sorted within each tier
4. First-match wins; `DENY` overrides `ALLOW` at equal priority
5. Conditions support: `equals`, `notEquals`, `in`, `notIn`, `greaterThan`, `lessThan`, `contains`, `startsWith`, `endsWith`, `between`, `hasRole`

To create an ABAC policy via the API:

```
POST /permissions/policies
Authorization: Bearer <token>  (requires ADMIN or SUPER_ADMIN)
Content-Type: application/json

{
  "name": "Block suspended users from projects",
  "effect": "DENY",
  "priority": 100,
  "target": {
    "resources": ["project:details"],
    "actions": ["read"],
    "roles": ["custom:team-member"]
  },
  "conditions": {
    "type": "attribute",
    "attribute": "user.status",
    "operator": "equals",
    "value": "SUSPENDED"
  }
}
```

To wire `AbacGuard` directly on a specific route (for custom policy factories beyond `PermissionGuard`):

```typescript
@UseGuards(AbacGuard)
@CheckPolicy((req) => ({
  resource: { type: 'page:dashboard', id: undefined },
  action: 'read',
  user: { id: req.user.id, roles: [req.user.role] },
  environment: { time: new Date().toISOString() },
}))
```
