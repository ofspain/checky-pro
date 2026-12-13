<!-- MODEL: Claude Opus 5.5 — Phase 6 (Implementation). -->

# frontend · T87 · Phase 6 — Implementation

## 1 · Production

| File | Change |
|---|---|
| `AccountLookup.tsx` | `unlock` (D1): `=== 'LOCKED'`; order activate, reinstate, unlock, suspend, delete; literal call reading its 200 |
| `ComplianceAccountActions.tsx` | `unlock` (D2): third action; literal call, status only |
| `catalogue.ts` | 10 `unlock*` keys (D3) |

No deviation from the freeze.

## 2 · Earlier suites, from their own failures

| Suite | Change |
|---|---|
| T28 copy | five `PERMITTED_STATE_COPY` rows (D4) and its pinned list |
| T28 gate | `=== 'locked'` ×1 |
| **T28 source display** | **Not in the freeze.** `i18n/catalogue.ts`'s `PERMITTED_STATE_DISPLAY` row admitted `locked`, `suspended`, `deleted`; the four "lockout" lines are a **source** hit in the catalogue file as well as a copy hit. `lockout` added to that row's words, with the reason |
| T28 comment | "the catalogue's three words are exactly the `PERMITTED_STATE_COPY` rows": stale since T83 (copy rows grew) and since T85 (some reach COMPLIANCE). Rewritten to the claim AC8 actually holds |
| Client census | two `POST` rows (lookup reader; form non-reader) |
| T56 | lookup 5 paths, `POST ×4`; form 3 paths, `POST ×3` |
| Key set | +10 |
| T86 named | its COMPLIANCE matrix list gains Unlock (D5). **T85 unchanged** (measured: it passes untouched) |

## 3 · Gates

Named **21 / 21**; whole **2945 / 2945**, 71 files; `tsc` 0; `oxlint` 0.
