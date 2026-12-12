<!-- MODEL: Claude Opus 5.5 — Phase 7 (Self-Review). -->

# frontend · T78 · Phase 7 — Self-Review

## 1 · Mutation result

| | |
|---|---|
| Record run | `07-mutation-run-pass1.txt`: baseline 0 of **2759**; **12 / 12** killed, all own; canary killed; 0 broken; 0 disagreements |
| Audit row | `07-mutation-run-row14.txt`: TR-T78-14 (URL) **killed/own**, run alone |
| Total | **13 / 13** regressions killed, canary live |

## 2 · Rows worth naming

| Row | What it proves |
|---|---|
| **TR-T78-5** | **Kimi's Phase 3 risk row was false**: a second, unguarded `key.prefix` render passes the de-duplicating source scan. **Killed only by AC4**, which is the guard's sole enforcement |
| TR-T78-3 | The guard's cut point is exact: two characters late leaks the start of the secret, and AC4's exact-text assertion fails |
| TR-T78-6 / -7 | The secret half beside the shown key (AC2 alone) and after a dismiss that keeps it (AC1; T76's suite also catches it) |
| TR-T78-8 / -9 | Extras T77's fixture never carried (a nested object; `token`): AC3 alone for -9 |
| TR-T78-10 | A create response returned to the list read, its plaintext pushed into an attribute: AC5 alone |
| TR-T78-11 to -14 | Console, storage, history state, URL: each killed by AC6; -11/-12 also by T35-era storage/console suites |

## 3 · Per-case audit (canary excluded)

| Case | Non-canary rows |
|---|---|
| fixture pin | none: a **record** case over test data |
| AC1 | TR-T78-7 (criterion); -4 kills its driver only |
| AC2 | TR-T78-6 |
| AC3 | TR-T78-8, -9 (criterion); -4 kills its driver probe only |
| AC4 | TR-T78-2, -3, -5 |
| AC5 | TR-T78-10 |
| AC6 | TR-T78-11, -12, -13, -14 |

## 4 · Limits, recorded

- **AC6's surfaces are not separately attributable.** The `url` surface serialises the router's whole location,
  state included, so TR-T78-13 (history state) may be killed by either surface. And under a memory router
  `window.history.state` is never written, so that half of the `history` surface is inert in this harness; the
  router's `location.state` is the real one.
- **AC2's "exactly once"** is a positive that makes the list negative non-vacuous; no row puts the secret twice
  inside the key view (that is T75's ground).
- **Not guarded (frozen D4):** a credential sent in `name` or a timestamp field.

## 5 · Gates

`tsc` 0, `oxlint` 0, **2759 / 2759**. No production change since Phase 6.
