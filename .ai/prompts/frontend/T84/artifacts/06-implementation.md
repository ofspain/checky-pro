<!-- MODEL: Claude Opus 5.5 — Phase 6 (Implementation). -->

# frontend · T84 · Phase 6 — Implementation

## 1 · Production

| File | Change |
|---|---|
| `features/admin/AccountLookup.tsx` | T83's delete generalised to `ActionName = 'activate' \| 'delete'` (plan 1-4); Activate added |
| `i18n/catalogue.ts` | Ten `admin.activate*` keys (D6) |

**T83's named suite passed unchanged** after the generalisation (21/21, with T81's 15 and T82's 32).

## 2 · Found while building

| Finding | Measured | Change |
|---|---|---|
| A shared `send()` returning the call | The client census classifies a call by **its own statement**; the `clone().json()` lived in the caller, so both `POST` and `DELETE` read as **non-readers**, a false row | One literal call per action, each reading its own 200 in its own statement |
| Module-scope tables | Sign-out's scan reported `AccountLookup.tsx`. It sees **3** of the **4** tables: `OFFERED`'s type contains `=>`, whose `=` ends the pattern early (FU-T39-1) | `NOT_SESSION_STATE` row, `declarations: 3`, the fourth named in the reason and the comment |

## 3 · Census, each from its own failure (8 failures in 5 files, then 1, then 0)

| Suite | Row |
|---|---|
| `generatedClientCalls…` | `AccountLookup.tsx` `POST` `reader` / `streams: true` |
| `screensRender…` | key set 170 → 180 |
| `identityErrors…` (T28) | gate rows: `!== 'deleted'` and `=== 'pending_verification'` replace T83's `account.status !==` (the receiver is now `shown`) |
| `accountStatesProduce…` (T56) | paths `{…, …/activate}`, methods `DELETE`, `GET`, `POST` |
| `signOutClears…` | `NOT_SESSION_STATE` row (§2) |

No T28 copy row was needed: no activate value names a forbidden state.

## 4 · Gates

Named **22 / 22** (first run); whole **2877 / 2877**, 68 files; `tsc` 0; `oxlint` 0.
