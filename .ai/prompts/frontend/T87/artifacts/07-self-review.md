<!-- MODEL: Claude Opus 5.5 — Phase 7 (Self Review). -->

# frontend · T87 · Phase 7 — Self Review

## 1 · Harness

`07-mutation-harness.py`: 22 rows (1 canary, 18 killable regressions, 1 equivalent, 2 predicted survivors).
Machinery `def as_tuple(value):` → `return 1 if broken else 0` byte-identical to T86's (12,488 chars); no appended rows
copied. Every anchor asserted unique before writing.

| Run | Result |
|---|---|
| Pass 1 (`07-mutation-run-pass1.txt`), rows 1-19 | **15 / 15 killable killed**, all own; canary live (14 failed); 18, 19 survived as predicted; **row 17 survived, disagreeing** |
| Pass 2 (`07-mutation-run-row20`-`22`), from the per-case audit | **3 / 3 killed**, 0 disagreements |
| **Total** | **18 / 18 killable killed** |

**Row 17 is equivalent, and the error is mine.** It swaps ADMIN Unlock's Cancel key for Reinstate's; both say
'Cancel' (`catalogue.ts:579`, `:592`), so the screen is identical. It is recorded here, not relabelled, so the
committed run stays true to the file that produced it.

**Predicted survivors:** 18 (ADMIN's unlock 409 line: the server never sends a 409 for unlock, measured, and no
ADMIN case drives one) and 19 (a 401 shows a line: OQ-T85-4).

## 2 · Per-case (canary excluded)

**21 / 22.** Pass 1 left the COMPLIANCE order (row 20), Cancel's focus target (21) and the key-leak case (22). The one
left is the `tasks.md` record, static, as T84-T86.

## 3 · Before the harness: a gap closed

Every case reads its expected line from the catalogue, so **rewording the success line to "was unlocked" would pass
the whole suite**: the very wording D3 rejected. A case now holds the copy itself (`bb251cb9`, committed before
mutating); row 16 is killed by it alone.

## 4 · Against the freeze

| D | Met | Rows |
|---|---|---|
| D1 ADMIN `=== 'LOCKED'`, order, body read | yes | 2-7 |
| D2 COMPLIANCE third action, body unread | yes | 1, 8, 9, 20 |
| D3 copy | yes; held by its own case | 10-16, 22 |
| D4 T28 rows | yes, plus a fifth table D4 missed: the catalogue's **source** display row needed `lockout` (06 §2) | inherited |
| D5 T86 list; T85 unchanged | yes | — |

## 5 · Gates

Named **22 / 22**; whole **2946 / 2946**, 71 files; `tsc` 0; `oxlint` 0.

## 6 · Open

OQ-T85-4 (401), OQ-T87-3 (unlock 409 kept though unreachable), OQ-T85-3, OQ-T83-4, OQ-T82-1, FU-T39-1.
