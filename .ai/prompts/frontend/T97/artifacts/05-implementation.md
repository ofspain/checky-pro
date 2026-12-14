<!-- MODEL: Claude Opus 5.5 — Phase 5 (Implementation). -->

# frontend · T97 · Phase 5 — Implementation

| File | Change |
|---|---|
| `features/admin/AuditLog.tsx` (new) | D1-D7: `readPage` (validates the page's flags and counts and each event's fields; `details` consulted only for a non-empty `name`); `load(page, accountUuid, focus)` with its own generation ref (a literal `GET '/admin/audit'`, `params.query` holding only `page` ≠ 0 and an applied `accountUuid`; never `size` or `sort`; only a 200 is read; a 401 sets nothing); read once on arrival without moving focus; a `<Form>` with the filter field (`isValidUuid` after trimming; blank clears) and "Show events"; a `StatusRegion` holding the refusal and, in a `FocusHolder`, the result line ("Page N of M", "No events." or the could-not-load line); an `EntryList` "Audit events"; Newer/Older offered by `first`/`last` |
| `features/admin/AdminScreen.tsx` | renders `<AuditLog />` for ADMIN or COMPLIANCE, after the role's own sections |
| `i18n/catalogue.ts` | 20 `audit*` keys; none names an account state (D8) |

## Fallout

| Suite | Edit |
|---|---|
| client census | an `AuditLog` GET reader |
| T56 admin modules | a FIFTH module, `{paths: ['/admin/audit'], methods: ['GET']}`, with the owner's decision cited beside it |
| credential `<Form>` table | an `AuditLog` row; 14 → 15 |
| design-system render sites | `AuditLog.tsx`; 21 → 22; union 44 → 45; the three quoting suites |
| key-set pin | +20 |
| **all 15 admin operation suites** | their fetch stub answers `GET /admin/audit` with an empty page, apart from `mockFetch` (D9). A first attempt wrapped `globalThis.fetch`, and **lint refused it** (L6's `no-restricted-properties` covers tests too). The route now lives inside each suite's own stub |

## Deviations: assertions edited, and why

| Suite | Edit | Why |
|---|---|---|
| `createRole`, `createRoleTemplate` | region count 3 → 4 | they pin ADMIN's whole screen; the audit region comes LAST, so each suite's index still names its own region |
| `adminSuspendAccount` | COMPLIANCE text inputs 1 → 2; ADMIN 5 → 6 | the filter field |
| `adminSuspendAccount`, `adminReinstateAccount`, `adminUnlockAccount` | in the "a 200 … neither appears or is read" case, the `Response.prototype` `json`/`text` spies now start AFTER arrival | the audit log parses its own page on arrival, and a prototype spy sees every response. The case is about the action's 200, which is still asserted never read |

## Gates

`tsc` 0, `oxlint` 0, whole **3268 / 3268**, 81 files.
