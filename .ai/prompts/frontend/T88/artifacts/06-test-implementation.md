<!-- MODEL: Claude Opus 5.5 — Phase 6 (Test Implementation). -->

# frontend · T88 · Phase 6 — Test Implementation

## 1 · Named suite

`adminOperation_getEffectiveRoles_matchesRoleMatrix.test.tsx`: **24 cases**.

| AC | Cases |
|---|---|
| AC1 | ADMIN row after Created; COMPLIANCE runs an action and sends no roles request, sees no field list |
| AC2 | lookup then roles, nothing else; field changed to B mid-lookup → A's roles; 404/403/500/transport → none (×4); invalid → nothing sent |
| AC3 | sorted + ', '; `[]` → None; Loading with the account shown, then names; 500/403/transport/object/number/not-JSON → failed, account still shown (×6) |
| AC4 | A's late roles never beside B; A's late **failure** never marks B; an action confirmed while roles load does not stop them (D2) |
| AC5 | markup is text; an unknown name is itself |
| AC6 | no key leak in loading/failed/None; `tasks.md` |

## 2 · Fallout outside the suite (from failures)

| File | Why | Change |
|---|---|---|
| T82 `adminOperation_adminGetAccount…` | 5 cases counted **all** requests (now +1 roles read); 1 pinned the labels | `lookups()` counts non-`/roles` requests; Roles appended to the label order |
| client census | a second `GET` in `AccountLookup`, `reader`, not streamed (as Kimi §6.1 said) | +1 row |
| T56 per-module pin | `/roles` path; methods `GET ×2` | updated |
| design-system key-set pin | 4 keys | +4 |

T28/T29 scans: **no change**. "Roles", "None", "Loading…", "Could not be loaded" carry no state word and no
forbidden key-name fragment.

## 3 · Gates

Named **24 / 24**; whole **2970 / 2970**, 72 files; `tsc` 0; `oxlint` 0.
