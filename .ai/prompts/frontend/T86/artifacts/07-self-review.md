<!-- MODEL: Claude Opus 5.5 — Phase 7 (Self Review). -->

# frontend · T86 · Phase 7 — Self Review

## 1 · Harness

`07-mutation-harness.py`: 33 rows (1 canary, 31 regressions, 1 predicted survivor). Machinery `def as_tuple(value):`
→ `return 1 if broken else 0` byte-identical to T85's (12,488 chars), copied **to that line only**: no appended rows
came along this time (T85 07 §1). Every anchor asserted unique before writing.

Comparing the machinery needed care. The new docstring quotes both boundary strings, so a plain `index()` found
the docstring and compared a 43-character slice. The check now anchors on `def as_tuple(value):`.

| Run | Result |
|---|---|
| Pass 1 (`07-mutation-run-pass1.txt`), rows 1-27 | **25 / 25 killed**, all own; canary live (13 failed); row 27 survived as predicted; 0 broken; **0 disagreements** |
| Pass 2 (`07-mutation-run-row28`-`33`), from the per-case audit | **6 / 6 killed**, 0 disagreements |
| **Total** | **31 / 31 killed**; 1 predicted survivor (27: a 401 is uncased, OQ-T85-4) |

## 2 · Per-case (canary excluded)

**23 / 24.** Pass 1 left four:

| Case | Why it was unkilled | Pass 2 |
|---|---|---|
| COMPLIANCE matrix (order, no submit) | no row changed the form's order | 28 |
| No key name leaks | no row broke a key | 29 |
| 404 | suspend's and reinstate's 404 lines are **the same words**, so the action-swap rows (11, 23) cannot tell them apart. The status mapping is **new shared code** (one `settle` for both actions); T85's mapping rows anchored on the code it replaced | 30-33 (one per status) |
| `tasks.md` | static, as T84 and T85 | — |

## 3 · Before the harness: a gap closed

Planning row 25 (the step names the **field**, not the snapshot) showed no case checked the step's message
**after** the field was edited: Confirm acted on A, while the message could have said B. Both the T85 and T86 snapshot
cases now assert the message still names A and not B (`1af3d793`, committed before any mutation). Row 25 is killed
by both suites.

## 4 · Against the freeze

| D | Met | Rows |
|---|---|---|
| D1 ADMIN `=== 'SUSPENDED'`, order | yes | 2-7 |
| D2 action table, busy on all | yes | 1, 15, 22, 23, 26, 28, 29 |
| D3 Enter only validates | **deviation**: a valid Enter withdraws a standing refusal | 16-19 |
| D4 snapshot, replace, focus | yes | 10, 13, 14, 20, 21, 25 |
| D5 one literal call each, body unread, stateless 409 | yes | 8, 9, 11, 12, 24, 30-33 |
| D6 keys | **deviation**: `reinstateAlreadyLiftedMessage` (T29 key-name scan) | 7, 12 |

## 5 · Gates

Named **24 / 24**; whole **2924 / 2924**, 70 files; `tsc` 0; `oxlint` 0.

## 6 · Open

OQ-T85-4 (401 uncased; rows T85-27, T86-27), OQ-T85-3, OQ-T83-4, OQ-T82-1, FU-T39-1.
