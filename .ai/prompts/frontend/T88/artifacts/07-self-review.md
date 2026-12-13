<!-- MODEL: Claude Opus 5.5 — Phase 7 (Self Review). -->

# frontend · T88 · Phase 7 — Self Review

## 1 · Harness

`07-mutation-harness.py`: 25 rows (1 canary, 21 killable, 1 equivalent, 2 predicted survivors).
Machinery `def as_tuple(value):` → `return 1 if broken else 0` byte-identical to T87's and T86's (12,488 chars).
Every anchor asserted unique before writing.

| Run | Result |
|---|---|
| Pass 1 (`07-mutation-run-pass1.txt`), rows 1-19 | **15 / 15 killable killed**, all own; canary live (17 failed); 18, 19 survived as predicted; **row 7 survived, disagreeing** |
| Pass 2 (`07-mutation-run-row20`-`25`), from the per-case audit | **6 / 6 killed**, 0 disagreements |
| **Total** | **21 / 21 killable killed** |

**Row 7 is equivalent; the row is my error.** It reads the roles for `accountUuid.trim()` instead of `target`. But
`loadRoles` is called inside the `.then` of the `submit()` that issued the lookup, and that callback closes over the
**submitting render's** `accountUuid`, which is the target. Editing the field to B makes a new render; the old
closure still holds A. The case it was aimed at ("field changed to B … the roles read is A's") still guards a real
regression (a read from the DOM or a ref), but no source mutant of this shape reaches it.

**Predicted survivors:**
- 18: a 401 roles read shows the failed line. No case drives a 401 (OQ-T85-4).
- 19: `submit()` not clearing roles. **Equivalent by construction**: roles are rendered only beside a shown account,
  and the 200 that shows the next account calls `loadRoles`, which sets Loading in the same batch. The clear is a belt.

**Breadth noted:** row 25 (an invalid entry reads roles) failed 7 cases across suites, because every invalid-entry case
anywhere now sees an unexpected request; its own targeted case is among them.

## 2 · Per-case (canary excluded)

**23 / 24.** Pass 1 left COMPLIANCE's no-read (row 20), the exact request list (21), the 403 / 500 / transport refusals
(22-24) and the invalid entry (25). The one left is the `tasks.md` record.

## 3 · Against the freeze

| D | Met | Rows |
|---|---|---|
| D1 after the lookup's 200 only, for the proven account | yes | 1, 8, 21-25 (7 equivalent) |
| D2 own counter: lookups supersede, actions do not | yes | 2-6 |
| D3 the row: sorted, ', ', None, Loading, failed, text | yes | 9-17 |
| D4 copy | yes | 15 |
| D5 COMPLIANCE unchanged | yes | 20 |

**Row 2 is Kimi's 03 §3.2 design, applied as a mutant.** It is killed by the D2 case alone ("an action confirmed while
the roles load does not stop them"). Without that case, the frozen correction would have been unmeasured.

## 4 · Fallout recorded in 06

T82's suite counted **all** requests in 5 cases and pinned the label order in one. Its counts now cover lookups only,
and Roles is appended to its label order. These are not deviations: the freeze made a second request part of every
successful lookup.

## 5 · Gates

Named **24 / 24**; whole **2970 / 2970**, 72 files; `tsc` 0; `oxlint` 0.

## 6 · Open

OQ-T85-4 (401, now also on the roles read), OQ-T87-3, OQ-T85-3, OQ-T83-4, OQ-T82-1, FU-T39-1.
