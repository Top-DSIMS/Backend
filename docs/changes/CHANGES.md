# TOP-DS-IMS API — Changelog

This document summarizes recent API changes: **standard list query parameters** across GET listing endpoints and the **dashboard** module.

---

## 1. Standard list query parameters (filtering & pagination)

All GET listing endpoints now support a **consistent set of optional query parameters** where applicable:

| Parameter   | Type    | Default | Description                                      |
| ----------- | ------- | ------- | ------------------------------------------------ |
| `limit`     | number  | 20      | Max records (1–100).                             |
| `offset`    | number  | 0       | Records to skip.                                 |
| `sortBy`    | string  | (per list) | Sort field (allowlist per endpoint).         |
| `sortOrder` | `asc` \| `desc` | `desc` | Sort direction.                   |
| `search`    | string  | —       | Text filter (name, title, description, etc.).    |
| `dateFrom`  | ISO 8601 | —      | Filter by date range start (where applicable).   |
| `dateTo`    | ISO 8601 | —      | Filter by date range end.                        |

Not every list supports all of these (e.g. audit logs have no `search`; groups have no `dateFrom`/`dateTo`). Entity-specific filters (e.g. `workspaceId`, `projectId`, `status`) are unchanged.

**Response shape:** Endpoints that support pagination return:

```json
{
  "data": [...],
  "total": 42,
  "page": 1,
  "limit": 20,
  "offset": 0
}
```

---

### Updated list endpoints

#### Projects — `GET /projects`

| Param     | Type   | Description |
| --------- | ------ | ----------- |
| `workspaceId` | UUID | Filter by workspace (unchanged). |
| `search`  | string | Search in name, referenceId, description (unchanged). |
| `limit`   | number | Default 20 (unchanged). |
| `offset`  | number | Default 0 (unchanged). |
| **`sortBy`**  | `name` \| `createdAt` \| `updatedAt` \| `status` | **New.** Default: `updatedAt`. |
| **`sortOrder`** | `asc` \| `desc` | **New.** Default: `desc`. |

---

#### Tasks — `GET /tasks`

| Param     | Type   | Description |
| --------- | ------ | ----------- |
| `projectId`, `workspaceId`, `status`, `assignedToId`, `search`, `limit`, `offset` | — | Unchanged. |
| **`sortBy`**  | `createdAt` \| `updatedAt` \| `dueDate` \| `title` \| `status` | **New.** Default: `createdAt`. |
| **`sortOrder`** | `asc` \| `desc` | **New.** |
| **`dateFrom`** | ISO date | **New.** Filter by `createdAt` ≥ value. |
| **`dateTo`**   | ISO date | **New.** Filter by `createdAt` ≤ value. |

---

#### Workspaces — `GET /workspaces`

| Param     | Type   | Description |
| --------- | ------ | ----------- |
| `search`  | string | Unchanged. |
| **`limit`**   | number | **New.** Default 20. List is now paginated. |
| **`offset`**  | number | **New.** Default 0. |
| **`sortBy`**  | `name` \| `createdAt` \| `type` \| `updatedAt` | **New.** Default: `createdAt`. |
| **`sortOrder`** | `asc` \| `desc` | **New.** |

**Note:** Response changed from a plain array to `{ data, total, page, limit, offset }`.

---

#### Users — `GET /users`

| Param     | Type   | Description |
| --------- | ------ | ----------- |
| `search`  | string | Unchanged. |
| **`limit`**   | number | **New.** Default 20. List is now paginated. |
| **`offset`**  | number | **New.** Default 0. |
| **`sortBy`**  | `name` \| `email` \| `createdAt` \| `updatedAt` | **New.** Default: `createdAt`. |
| **`sortOrder`** | `asc` \| `desc` | **New.** |

**Note:** Response changed from a plain array to `{ data, total, page, limit, offset }`.

---

#### Announcements — `GET /announcements`

| Param     | Type   | Description |
| --------- | ------ | ----------- |
| `workspaceId` | UUID | Unchanged. |
| **`limit`**, **`offset`** | number | **New.** Defaults 20, 0. |
| **`search`**  | string | **New.** Search in title/content. |
| **`sortBy`**  | `createdAt` \| `title` \| `updatedAt` | **New.** |
| **`sortOrder`** | `asc` \| `desc` | **New.** |
| **`dateFrom`**, **`dateTo`** | ISO date | **New.** Filter by `createdAt`. |

**Note:** Response changed to paginated `{ data, total, page, limit, offset }`.

---

#### Documents — `GET /documents`

| Param     | Type   | Description |
| --------- | ------ | ----------- |
| `entityId` | UUID | Unchanged. |
| **`limit`**, **`offset`** | number | **New.** Defaults 20, 0. |
| **`search`**  | string | **New.** Search in name/description. |
| **`sortBy`**  | `createdAt` \| `name` \| `updatedAt` | **New.** |
| **`sortOrder`** | `asc` \| `desc` | **New.** |

**Note:** Response changed to paginated `{ data, total, page, limit, offset }`.

---

#### Audit logs — `GET /audit-logs`

| Param     | Type   | Description |
| --------- | ------ | ----------- |
| `actorUserId`, `entityType`, `entityId`, `action`, `messageContains`, `from`, `to`, `limit`, `offset` | — | Unchanged. |
| **`sortBy`**  | `createdAt` \| `action` | **New.** Default: `createdAt`. |
| **`sortOrder`** | `asc` \| `desc` | **New.** |

---

#### Approvals — `GET /approvals`

| Param     | Type   | Description |
| --------- | ------ | ----------- |
| `requesterId`, `accepterId`, `status`, `limit`, `offset` | — | Unchanged. |
| **`sortBy`**  | `createdAt` \| `submittedAt` \| `status` \| `updatedAt` | **New.** |
| **`sortOrder`** | `asc` \| `desc` | **New.** |
| **`dateFrom`**, **`dateTo`** | ISO date | **New.** Filter by `createdAt`. |

---

#### Calendar (time slots) — `GET /calendar`

| Param     | Type   | Description |
| --------- | ------ | ----------- |
| `userId`, `from`, `to`, `status` | — | Unchanged. |
| **`limit`**, **`offset`** | number | **New.** Defaults 20, 0. |
| **`sortBy`**  | `startTime` \| `createdAt` \| `endTime` | **New.** Default: `startTime`. |
| **`sortOrder`** | `asc` \| `desc` | **New.** |

**Note:** Response changed to paginated `{ data, total, page, limit, offset }`.

---

#### Milestones — `GET /milestones`

| Param     | Type   | Description |
| --------- | ------ | ----------- |
| `projectId` | UUID | Unchanged. |
| **`limit`**, **`offset`** | number | **New.** Defaults 20, 0. |
| **`search`**  | string | **New.** Search in name/description. |
| **`sortBy`**  | `dueDate` \| `name` \| `createdAt` \| `updatedAt` | **New.** Default: `dueDate`. |
| **`sortOrder`** | `asc` \| `desc` | **New.** |

**Note:** Response changed to paginated `{ data, total, page, limit, offset }`.

---

#### Notifications — `GET /notifications`

| Param     | Type   | Description |
| --------- | ------ | ----------- |
| `limit`, `offset` | — | Unchanged. |
| **`sortBy`**  | `createdAt` | **New.** |
| **`sortOrder`** | `asc` \| `desc` | **New.** |
| **`read`**  | `true` \| `false` | **New.** Filter by read status. |

---

#### Groups — `GET /groups`

| Param     | Type   | Description |
| --------- | ------ | ----------- |
| **`search`**  | string | **New.** Search in name/description. |
| **`limit`**, **`offset`** | number | **New.** Defaults 20, 0. |
| **`sortBy`**  | `name` \| `createdAt` \| `updatedAt` | **New.** Default: `name`. |
| **`sortOrder`** | `asc` \| `desc` | **New.** |

**Note:** Response changed to paginated `{ data, total, page, limit, offset }`.

---

#### Favorites — `GET /favorites`

| Param     | Type   | Description |
| --------- | ------ | ----------- |
| **`limit`**, **`offset`** | number | **New.** Defaults 20, 0. |
| **`sortBy`**  | `createdAt` | **New.** |
| **`sortOrder`** | `asc` \| `desc` | **New.** |

**Note:** Response changed to paginated `{ data, total, page, limit, offset }`.

---

#### Admins — `GET /admins`

| Param     | Type   | Description |
| --------- | ------ | ----------- |
| **`search`**  | string | **New.** Search in linked user name, email, referenceId. |
| **`limit`**, **`offset`** | number | **New.** Defaults 20, 0. |
| **`sortBy`**  | `createdAt` \| `updatedAt` | **New.** |
| **`sortOrder`** | `asc` \| `desc` | **New.** |

**Note:** Response changed to paginated `{ data, total, page, limit, offset }`.

---

#### Admin users — `GET /admins/users`

| Param     | Type   | Description |
| --------- | ------ | ----------- |
| **`search`**  | string | **New.** Search in name, email, etc. |
| **`limit`**, **`offset`** | number | **New.** |
| **`sortBy`**  | `name` \| `email` \| `createdAt` \| `updatedAt` | **New.** |
| **`sortOrder`** | `asc` \| `desc` | **New.** |

---

#### Workspace tasks — `GET /workspaces/:id/tasks`

| Param     | Type   | Description |
| --------- | ------ | ----------- |
| `limit`, `offset` | — | Unchanged. |
| **`sortBy`**  | `createdAt` \| `updatedAt` \| `dueDate` \| `title` \| `status` | **New.** |
| **`sortOrder`** | `asc` \| `desc` | **New.** |
| **`status`**, **`search`**, **`dateFrom`**, **`dateTo`** | — | **New.** Pass-through to task list. |

---

#### Project teams — `GET /projects/:projectId/teams`

| Param     | Type   | Description |
| --------- | ------ | ----------- |
| **`limit`**, **`offset`** | number | **New.** Defaults 20, 0. |
| **`sortBy`**  | `createdAt` \| `updatedAt` | **New.** |
| **`sortOrder`** | `asc` \| `desc` | **New.** |

**Note:** Response changed to paginated `{ data, total, page, limit, offset }`.

---

#### Workspace teams — `GET /workspaces/:id/teams`

| Param     | Type   | Description |
| --------- | ------ | ----------- |
| **`limit`**, **`offset`** | number | **New.** Defaults 20, 0. |
| **`sortBy`**  | `name` \| `createdAt` \| `updatedAt` | **New.** |
| **`sortOrder`** | `asc` \| `desc` | **New.** |

**Note:** Response changed to paginated `{ data, total, page, limit, offset }`.

---

## 2. Dashboard module (new)

### Permission

- **Resource:** `system:dashboard`
- **Action:** `read`
- Must be assigned to the user’s authority bundle (e.g. GLOBAL or WORKSPACE) to access the dashboard.

### Endpoint

**`GET /dashboard`** — Get dashboard overview

Returns aggregated metrics and widget data. Scope is derived from the current user:

- **GLOBAL** authority: all workspaces, projects, and tasks.
- **WORKSPACE** authority: only the user’s primary workspace.

**Query parameters**

| Parameter  | Type   | Required | Description |
| ---------- | ------ | -------- | ----------- |
| `preset`   | string | No       | Predefined range: `last7Days`, `last30Days`, `thisMonth`, `lastMonth`, `thisQuarter`, `thisYear`. |
| `dateFrom` | string | No       | ISO 8601 start. Ignored if `preset` is set. |
| `dateTo`   | string | No       | ISO 8601 end. Ignored if `preset` is set. |

**Example**

```http
GET /dashboard?preset=last30Days
GET /dashboard?dateFrom=2026-01-01T00:00:00.000Z&dateTo=2026-03-31T23:59:59.999Z
```

**Response**

Dashboard payload includes (depending on implementation):

- `summaryCards` — High-level counts (e.g. projects, tasks).
- `taskActivity` — Time-based task metrics.
- `staffStatus` — Staff/assignee overview.
- `budgetUtilisation` — Budget usage.
- `projects` — Project list widget.
- `upcomingSchedule` — Upcoming items.
- `recentAudit` — Recent audit entries.
- `announcements` — Announcements.
- `teamStatus` — Team status widget.

---

## 3. Implementation notes

- **Sort allowlist:** Each list endpoint only allows specific `sortBy` values to avoid invalid columns and injection.
- **Common DTO:** `PaginationDto` (or extended list DTOs) includes optional `sortBy` and `sortOrder`; validation uses `@IsIn(['asc','desc'])` for `sortOrder`.
- **Helper:** `buildOrderBy(sortBy, sortOrder, allowedFields, defaultField)` in `src/common/dto/pagination.dto.ts` builds Prisma `orderBy` safely.
