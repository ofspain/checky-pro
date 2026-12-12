<!-- MODEL: Claude Opus 5.5 — Phase 2 (Task Implementation Brief). -->

# frontend · T81 · Phase 2 — Task Implementation Brief

## Task

**T81 — Admin area hidden from other roles** (`tasks.md:153`, R27).

## Purpose

The admin operations (T82+) need a home that only ADMIN and COMPLIANCE can reach from the SPA. Everyone else must
not see a trace of it. The server enforces every operation regardless; this is about not offering what will fail.

## Scope

**In:** reading `roles` from the current access token; an Admin entry in the banner for ADMIN / COMPLIANCE; the
`/app/admin` screen shell; the non-admin redirect. **Out:** every admin operation (T82+); per-role operation lists.

## Business Rules

R27; L3; L16; R21 / L18 (roles per token).

## Locked Decisions

L3, L11, L16, L18.

## Dependencies

`accessToken.current()`; `AuthenticatedLayout`; `routes.tsx`; `TextLink`.

## Inputs

The current access token (a JWT with `roles`).

## Outputs

An entry and a screen for ADMIN / COMPLIANCE; nothing for anyone else.

## State Changes

None persisted. Roles are derived from the token at render.

## Files to Create

- `auth/roles.ts`: `currentRoles(): readonly string[]` (decode the payload; `[]` on anything malformed) and
  `canSeeAdminArea(roles)`.
- `features/admin/AdminScreen.tsx`: heading + one line.
- `features/admin/adminAreaHiddenFromOtherRoles.test.tsx`.

## Files to Modify

`routes.tsx` (element for `admin`, guarded); `AuthenticatedLayout.tsx` (the entry); `catalogue.ts`; census rows
(module-scope scan, render sites, catalogue key set) from their own failures.

## Files NOT to Modify

`spec/**`, `contracts/**`, `services/**`, `auth/accessToken.ts` (no second copy of the token, no new export unless
its own header allows it).

## Acceptance Criteria

| AC | Criterion |
|---|---|
| **AC1** | `roles: ["ADMIN"]` and `roles: ["COMPLIANCE"]` (and either with others): banner shows an Admin link to `/app/admin`; `/app/admin` renders `AdminScreen` with focus on its heading |
| **AC2** | `[]`, `["MERCHANT"]`, `["USER"]`, `["admin"]` (case), `["SUPPORT"]`: **no Admin link in any authenticated screen**, and `/app/admin` **redirects to home**; the word "admin" appears nowhere in the rendered document |
| **AC3** | Malformed token (not three parts, bad base64url, non-JSON), `roles` absent, `roles` a string, entries non-strings: AC2's outcome, no throw |
| **AC4** | ADMIN → renewal to a USER token: the link goes and `/app/admin` redirects; USER → ADMIN: it appears |
| **AC5** | Source: no storage, no `console`, no module-scope cache of roles; `currentRoles` reads `accessToken.current()` each call |
| **AC6** | Catalogue words; census rows |

## Required Tests

`adminAreaHiddenFromOtherRoles`; harness (45th copy), canary, per-case audit.

## Constraints

- **Exact, case-sensitive match** on `ADMIN` / `COMPLIANCE` (the claim is upper-case, measured).
- **Decoding is display-only.** No signature check (the SPA holds no key and the server re-checks every call).
- Base64url decoding must handle missing padding and `-`/`_`; UTF-8 safe.
- The redirect must not flash the admin screen first.

## Open Questions

OQ-T81-1 (redirect home: proposed), OQ-T81-2 (banner entry: proposed), OQ-T81-3 (COMPLIANCE unmeasured;
measure with `bin/grant-role` at Phase 6 if the stack allows).
