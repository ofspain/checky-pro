<!-- MODEL: Claude Opus 5.5 — Phase 1 (Specification Extraction). -->

# frontend · T88 · Phase 1 — Specification Extraction

## 1 · Rules

| ID | Rule | Source |
|---|---|---|
| R27 | ADMIN is offered `getEffectiveRoles`; COMPLIANCE is not; its own named test | `requirements.md:89-97`, contract `[ADMIN]` |
| D-033 | the status view is ADMIN-only | `design.md:21-26` |
| L4, L6, L11 | as before | `design.md` |

## 2 · Acceptance criteria

| AC | Criterion |
|---|---|
| AC1 | ADMIN: after a successful lookup, a Roles row; COMPLIANCE: no roles request, ever |
| AC2 | Fetched only after the lookup's 200, for the **shown** account; not on 404/403/other |
| AC3 | `["A","B"]` → both names; `[]` → "None"; loading → a loading word; failure → "Could not be loaded" in the row, the rest of the account still shown |
| AC4 | A new lookup supersedes roles in flight: A's late roles never render beside B |
| AC5 | Names rendered as text, never as HTML; an unknown role name renders as itself |
| AC6 | Census from failures |

## 3 · Open questions

| # | Proposal |
|---|---|
| **OQ-T88-1** | Fetch roles **automatically** with every successful lookup (one extra `GET`), not behind a "Show roles" button. T89-T92 act on this list, so it is needed whenever an account is shown |
| OQ-T88-2 | Order the names **as the server sends them**, or sorted? Proposal: sorted, so the row is stable across reloads; the contract gives no order |
| OQ-T88-3 | A malformed 200 (not an array of strings) → the failure line, not a crash |
| OQ-T88-4 | Copy: `rolesLabel` 'Roles', `rolesNone` 'None', `rolesLoading` 'Loading…', `rolesFailed` 'Could not be loaded' |
