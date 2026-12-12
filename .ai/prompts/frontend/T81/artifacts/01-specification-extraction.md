<!-- MODEL: Claude Opus 5.5 — Phase 1 (Specification Extraction). -->

# frontend · T81 · Phase 1 — Specification Extraction

## 1 · Rules

| ID | Rule | Source |
|---|---|---|
| **R27** | ADMIN and COMPLIANCE are offered their operations; *"Any other role SHALL NOT see the admin area."* | `requirements.md:89-98` |
| R21 / L18 | Renewal replaces the token; roles are per-issuance | `token-claims.md:48` |
| L3 / L16 | The token is never copied or stored; nothing derived from it is persisted | `design.md`; `accessToken.ts` header |
| contract | `roles` claim | `token-claims.md:25` |
| R20 | *"SHALL NOT read PII or verification state from the access token"* — roles are neither | `requirements.md:67` |

## 2 · Acceptance criteria

| AC | Criterion | Req |
|---|---|---|
| AC1 | A visitor whose token's `roles` includes ADMIN or COMPLIANCE sees an entry to the admin area in the authenticated banner, and `/app/admin` renders the admin screen | R27 |
| AC2 | **USER (`[]`), MERCHANT, and any other role set**: no entry anywhere, and `/app/admin` renders **no admin screen** (U2: redirect to home) | R27 |
| AC3 | A malformed token, a missing `roles`, a non-array or non-string entries: treated as no roles (AC2) | U5 |
| AC4 | After a renewal that changes the roles, the area follows the new token | U4 |
| AC5 | Roles are read from the in-memory token at render; never stored, copied into state that outlives it, or logged | L3, L16 |
| AC6 | The admin screen in T81 is a shell: heading and the catalogue words; operations arrive in T82+ | scope |

## 3 · Open questions

| # | |
|---|---|
| OQ-T81-1 | U2: redirect a non-admin to home, or render a not-found? Proposal: **redirect to home**, as the SPA does for unknown paths (to sign-in) — never a page that confirms an admin area exists |
| OQ-T81-2 | Where the entry lives: the banner (every authenticated screen) vs home. Proposal: **banner** |
| OQ-T81-3 | COMPLIANCE token unmeasured (U6); fixtures follow the ADMIN shape |
