<!-- MODEL: Claude Opus 5.5 — Phase 7 (Self-review and mutation). -->

# frontend · T125 · Phase 7 — Self-review and mutation

## 1 · Runs

`07-mutation-harness.py` is the 87th copy of the machinery, byte-identical to T124's from `def as_tuple` on. It mutates
the screen and `api/client.ts` (row 15). The baseline is **3882/3882**: 3881 plus the repeat case.

**Before the run:**
- **An equivalent line was removed from production.** `dropped = false;` changed nothing: every open after the first
  follows a drop, which sets the flag again (T114 and T123 precedent).
- **A case was added** for row 10: a repeat of a shown item on the reopened stream must not hold the missed items
  below it.

| Pass | Rows | Result |
|---|---|---|
| 1 (`07-harness-run-pass1.txt`) | 1-15 | **14/14 killed**, all own, no disagreements |
| by hand | the `tasks.md` record | **killed**, restored with `git checkout` |

## 2 · Per-case audit (canary excluded)

**17/18 from the harness, each on its own assertion, and 18/18 with the record.**

| Group | Rows |
|---|---|
| AC1 | 2, 3 and 15 |
| AC2 (the measured pair) | 6, 7 and 8 |
| AC3 | 4, 5, 9 and 10 |
| AC4 | 14 |
| AC5 | 11, 12 and 13 |

**Not measured:**
- **D4** (nothing lands after leaving, 05 §2).
- **`inFlight.delete`.** It only keeps finished reads' sets from collecting ids. Behaviour is identical without it, so
  it is kept for hygiene, with no row.

## 3 · Self-review

- **One merge serves mount and resume**, so T123's 35 cases pass unchanged.
- **Matching is by `notificationUuid` alone**, in both directions (rows 7, 8), as the measured ns/µs pair requires.
- **No sort:** order comes from where each item is inserted.
- **The census is unchanged:** there is still one `GET` call site.
