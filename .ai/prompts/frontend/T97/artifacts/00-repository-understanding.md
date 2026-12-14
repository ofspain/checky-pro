<!-- MODEL: Claude Opus 5.5 — Phase 0 (Repository Understanding). -->

# frontend · T97 · Phase 0 — Repository Understanding

| | |
|---|---|
| **Task** | T97 — listAuditEvents (R27) |
| **Statement** | *"listAuditEvents. Verifies `adminOperation_listAuditEvents_matchesRoleMatrix`. Cites R27."* (`tasks.md:169`) |
| **Roles** | **ADMIN and COMPLIANCE**: the only operation in R27's two lists other than suspend/reinstate/unlock that COMPLIANCE holds, and the first in T82-T97 that BOTH roles read |
| **Builds on** | `AdminScreen` (renders `AccountLookup` for ADMIN, `ComplianceAccountActions` for COMPLIANCE), T94/T96's list pattern, `Timestamp` (T77) |
| **Last** | T97 is the last R27 operation |

## 1 · Contract

`GET /admin/audit`, **`[ADMIN, COMPLIANCE]`**; query `accountUuid` (uuid, optional), `page` (default 0), `size`
(default 50), `sort` (default `occurredAt,desc`); `200 AuditEventPage` — Spring Data's raw `PageImpl` shape: `content`
of `AuditEventResponse {id int64, occurredAt date-time, eventType string, outcome SUCCESS|FAILURE, accountUuid?,
actorUuid?, ip?, userAgentHash?, traceId?, details object}` plus `totalPages`, `totalElements`, `last`, `first`,
`numberOfElements`, `size`, `number`, `empty` (`auth.yaml:562-600, 927-1000`). Only the 200 is listed.

## 2 · Measured live (2026-12-14; 203 events on the LOCAL stack)

| Request | Result |
|---|---|
| no token / MERCHANT | 401 / 403 |
| **COMPLIANCE**, ADMIN | **200**, the same page |
| default | `size` 50, `number` 0, newest first (`id` 205, 204, …), every page field the contract lists present |
| `size=10`; `size=1000`; **`size=2001`** | 10; 1000; **clamped to 2000** |
| `size=0`, `size=-1`, `page=-1`, `page=abc` | **silently replaced by the defaults** (50; page 0) |
| `page=4` (the last); `page=5`, `page=999` | 3 events, `last: true`; **0 events**, `last: true`, `number` echoes the request |
| `sort=occurredAt,asc`, `sort=id,asc`, `sort=eventType` | 200, honoured |
| **`sort=nope`**, **`sort=occurredAt,sideways`** | **500** `internal-error` |
| `accountUuid` of an account | only its events (1 for a fresh account) |
| `accountUuid` upper-cased | the same events |
| `accountUuid` unknown | 200, **0 events** (not 404) |
| **`accountUuid=not-a-uuid`** | **500** |
| `accountUuid=` (empty) | no filter |
| **COMPLIANCE with `accountUuid`** | **200, that account's events** |
| outcomes seen | `SUCCESS`, `FAILURE` |
| 18 event types seen | `account.activated` (90), `api_key.created`, `account.deleted`, `account.suspended`, `role.assigned`, `role_template.assigned`, `login.failed`, `mfa.failed`, `role_template.removed`, `role.removed`, `account.reinstated`, `mfa.disabled`, `api_key.revoked`, `mfa.recovery_codes_regenerate_failed`, `mfa.recovery_codes_regenerated`, `mfa.disable_failed`, `account.unlocked`, `api_key.exchanged` |
| `details` | `{}`, except role/template assign/remove: `{name: string}` |
| `actorUuid` / `accountUuid` null | 4 / 3 of 203 |
| `ip`, `userAgentHash` | set on 8 (`login.failed`); `traceId` set on none |

## 3 · Unknowns

| # | |
|---|---|
| U1 | **COMPLIANCE + an account filter is an account's state history** (`account.suspended`, `account.deleted`, …). D-033 kept the status VIEW ADMIN's alone; the contract grants COMPLIANCE this read with the filter. The SPA follows the contract (R27 names it) and the overlap goes to the owner |
| U2 | Words for event types: the catalogue cannot know every type the server will add; a raw `eventType` is a machine value, like a role name |
| U3 | Which fields to show: `ip` and `userAgentHash` are personal data, `traceId` is empty everywhere measured |
| U4 | The two 500s the SPA could cause (sort, a malformed UUID) are both avoidable on the client |
