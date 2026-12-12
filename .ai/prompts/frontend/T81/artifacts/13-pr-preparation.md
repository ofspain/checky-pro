<!-- MODEL: Claude Opus 5.5 — Phase 13 (PR Preparation). -->

# frontend · T81 · Phase 13 — PR Preparation

| | |
|---|---|
| **Consumes** | `12-specification-verification.md` — **PASS** |
| **Status** | **CLOSED — PASS** |

## Commit title

```
frontend(T81): the admin area is offered to ADMIN and COMPLIANCE only (R27)
```

## Commit message

```
Roles are read from the access token's `roles` claim - the only client-visible
source, measured for all four roles - per call and display only; the server
authorises every operation again. ADMIN and COMPLIANCE get a banner link and
an admin screen shell. Everyone else gets no link and no trace of the word,
and /app/admin replaces itself with home before the screen can mount. The
link re-reads on every navigation, since the pathless layout otherwise never
re-renders. Earlier bounds (one token decoder, no role gate, L5's USER/MERCHANT
rule) now name these exceptions explicitly, each with a lower-bound control.
Also closes OQ-T78-2: two sign-in cases waited two fixed turns for real
crypto.subtle.

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
```

## Files changed

| File | Change |
|---|---|
| `auth/roles.ts` | **new** |
| `features/admin/AdminRoute.tsx`, `AdminScreen.tsx` | **new** |
| `features/admin/adminAreaHiddenFromOtherRoles.test.tsx` | **new**, 15 cases |
| `app/routes.tsx`, `app/AuthenticatedLayout.tsx`, `i18n/catalogue.ts` | route, link, three keys |
| 15 earlier suites | census, allowlist rows, the L5 case, the flake fix |

## Testing performed

Named **15 / 15**; whole **2801 / 2801**; `tsc` / `oxlint` 0 / 0; harness **22 / 22 killed**, both predicted
survivors survived, canary live.

## Open, carried

D6; OQ-T79-2, OQ-T79-3, `design.md:131`, OQ-T74-4, OQ-T74-5, OQ-T75-3, OQ-T76-1, OQ-T76-3.

## Next

**T82 — adminGetAccount** (`tasks.md:154`, R27): the first operation inside the admin area, ADMIN only; makes L4's
D-033 carve-out live.
