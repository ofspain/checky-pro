<!-- MODEL: Claude Opus 5.5 — Phase 6 (Implementation). -->

# frontend · T83 · Phase 6 — Implementation

## 1 · Production

| File | Change |
|---|---|
| `features/admin/AccountLookup.tsx` | Delete, confirmation, request, outcomes (plan steps 1-4). `sameAccount(body, target)` accepts a 200 body only if it is the deleted account |
| `i18n/catalogue.ts` | Ten `admin.delete*` keys (D7) |

## 2 · Census, each from its own failure (first whole run: 8 failures in 4 files, all expected)

| Suite | Failure | Row |
|---|---|---|
| `generatedClientCallsDoNotParseBodiesTheyNeverRead` | census 14 → 15 | `AccountLookup.tsx` `DELETE` `reader` / `streams: true` (D5) |
| `screensRenderThroughDesignSystemPrimitivesOnly` | key set 160 → 170 | ten keys. Render sites unchanged (18): `AccountLookup` already was one |
| `identityErrorsIndistinguishable…` (T28) | four catalogue values name a state | `PERMITTED_STATE_COPY` +4 (`deleteConfirmMessage`, `deletedMessage`, `deleteAlreadyDeletedMessage`, `deleteFailedMessage`); its pinned key list updated |
| same | four AC9 cases: `account.status !==` | `PERMITTED_ROLE_GATES` +1 (`AccountLookup.tsx`, count 1): withholding Delete from a `DELETED` account, behind ADMIN |
| `accountStatesProduceIdentical…` (T56) | literals `[path, path]` | D10: the literal **set** is the one path; the methods on it are exactly `DELETE`, `GET` |

`sasRefusal…` (T29) did not fail: none of the new values names locked or suspended.

## 3 · Gates

Named **20 / 20** (first run); whole **2854 / 2854**, 67 files; `tsc` 0; `oxlint` 0. Green on the first run, so
Phase 7 must show each case can fail.
