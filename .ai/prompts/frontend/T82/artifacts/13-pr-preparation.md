<!-- MODEL: Claude Opus 5.5 — Phase 13 (PR Preparation). -->

# frontend · T82 · Phase 13 — PR Preparation

| | |
|---|---|
| **Consumes** | `12-specification-verification.md` — **PASS** |
| **Status** | **CLOSED — PASS** (OQ-T82-1 open to the owner) |

## Commit title

```
frontend(T82): ADMIN can look up an account by ID (adminGetAccount, R27, D-033)
```

## Commit message

```
The admin screen gains an account lookup for ADMIN only; COMPLIANCE sees the
screen without it (the server 403s it, measured). The ID is validated as an
RFC 4122 UUID before anything is sent; the result shows ID, email,
verification, status and creation time through catalogue words, and 404/403/
other/transport failures each get their own line naming the ID. Every submit
starts a new generation, so a stale response never lands over a newer state,
and the live region announces busy, found and every outcome. L4's scans admit
this one module by name, bounded to one ADMIN-gated importer.
Also closes OQ-T78-2 for the whole tree: the sign-in suites now wait for the
PKCE digest itself rather than a fixed number of turns.

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
```

## Files changed

| File | Change |
|---|---|
| `features/admin/AccountLookup.tsx` | **new** |
| `features/admin/adminOperation_adminGetAccount_matchesRoleMatrix.test.tsx` | **new**, 32 cases |
| `features/admin/AdminScreen.tsx`, `auth/roles.ts` (`hasRole`), `i18n/catalogue.ts` | gate, helper, 21 keys |
| 10 earlier suites | census rows, D-033 bounds, the digest-settling flake fix |

## Testing performed

Named **32 / 32**; whole **2834 / 2834**; `tsc` / `oxlint` 0 / 0; harness **21 / 21 killed**, one equivalent
(row 12), canary live.

## Open, carried

OQ-T82-1 (owner), OQ-T82-2, OQ-T82-3, D6; OQ-T79-2, OQ-T79-3, `design.md:131`, OQ-T74-4, OQ-T74-5, OQ-T75-3,
OQ-T76-1, OQ-T76-3.

## Next

**T83 — adminDeleteAccount** (`tasks.md:155`, R27): the first destructive admin operation, ADMIN only.
