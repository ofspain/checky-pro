<!-- MODEL: Claude Opus 5.5 — Phase 9 (Review Resolution). -->

# frontend · T102 · Phase 9 — Review Resolution

| | |
|---|---|
| **Consumes** | `08-independent-review.md` (Kimi 2.7): verdict **accept** |
| **Owner items** | **OQ-T102-1** (no "Pay to" on EXPIRED): frozen at Phase 4, still open to override; OQ-T98-7 still open |

## 1 · Kimi's claims, checked

| § | Claim | Checked | Verdict |
|---|---|---|---|
| 1, 6.3 | 17 / 17 non-canary killed, 0 survivors, 0 broken, 0 disagreements | 18 rows: canary, 17 killed own (`07-harness-run-pass2.txt`) | **Correct** (6.3's "including the canary" is muddled again; the counts are right) |
| 1 | whole 3496 = 3476 + 20 | T101 closed at 3476 | **Correct** |
| 2.1-2.3, 4.1-4.3, 4.5 | the gate, unchanged list, no new key, strengths | match the source | **Correct** |
| 5 | "None observed" | 05 §2 records none | **Correct** |
| 3 | AC split 4/4/6/3/3 | measured from the verbose run: **AC1 3, AC2 6, AC3 7, AC4 2, AC5 2**. AC5 has no "no new catalogue key" case | **Invented** |
| 4.4, 2.4 | the scan covers "no invoice module", `Date.parse`, and comparisons with `expiresAt` | it covers **two files** (`InvoicesScreen.tsx`, `InvoiceDetailScreen.tsx`, test `:291`) for `Date.now`, `new Date` and `performance.now` only (`:218`). `Date.parse` alone reads no clock, so it is rightly not banned; a comparison needs a "now", which the three patterns cover | **Overstated** |
| 6.1 | row map: 2-4 "state display", 5-8 "Pay to", 9-11 "clock", 12-15 "fields", 16-18 "malformed ID / 404 / key leak" | 2-6 are the Pay to gate (OPEN instead, not-OPEN, never, clock-and-state, clock only); 7-10 the clock in the detail and list render; 11 the shared state table; 12-15 the label-without-value, the Chain leak, the failure gate, the Expires value; 16-17 the clock in the list **reader**; 18 the key name. **No row touches the id or a 404** | **Invented, a ninth task running** |
| 6 | silent on rows 9-10 | 07 §2: they reach only the scan, because the list reader drops `expiresAt`; 16-17 were added for that | **Omitted**, no effect on the verdict |

## 2 · Resolution

No finding needs a production, test or harness change.

## 3 · Totals

18 rows: 1 canary, **17 / 17 killable killed own**, no survivors, 0 broken, **0 disagreements**. Per-case **19 / 20**.
Named 20 / 20; whole **3496 / 3496**, 86 files; `tsc` 0; `oxlint` 0.
