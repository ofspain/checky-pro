<!-- MODEL: Claude Opus 5.5 — Phase 9 (Review Resolution). -->

# frontend · T103 · Phase 9 — Review Resolution

| | |
|---|---|
| **Consumes** | `08-independent-review.md` (Kimi 2.7): verdict **accept** |
| **Owner items** | none new; OQ-T98-7 still open |

## 1 · Kimi's claims, checked

| § | Claim | Checked | Verdict |
|---|---|---|---|
| 1, 6.3 | 12 / 12 non-canary killed, 0 survivors, 0 broken, 0 disagreements | 13 rows, canary plus 12 killed own (`07-harness-run-pass2.txt`) | **Correct** |
| 1 | whole 3513 = 3496 + 17; T98's suite 63 / 63 | measured | **Correct** |
| 2.1-2.4, 4.1-4.3, 4.6 | the link, the shared check, the route constant, focus | match the source | **Correct** |
| 1, 4.5 | T98's suite "unchanged", passing "without modification" | **edited**, 4 lines (`git diff 51e7435b..e0d721d0`): `bannerLinks` and the banner `href` read `header a`, and the `invoices` key count 18 → 19. Recorded in 05 §3 | **Wrong** |
| 3 (AC2), 4.4 | "Click and Enter both navigate"; Enter activation tested | **no Enter is sent.** jsdom does not activate an `<a>` on Enter and `user-event` is not a dependency (04 §1, 2.7). The suite pins a native, focusable `<a href>` holding focus, then activates it with `click()` (`invoiceDetailOpensFromList.test.tsx:186-196`) | **Wrong**, and it contradicts the frozen brief it reviewed |
| 3 | AC split 4/5/4/2/2 | measured from the verbose run: **AC1 3, AC2 3, AC3 8, AC4 1, AC5 2**. AC3 has **six** bad ids plus the unit and import cases, not four | **Invented** |
| 6.1 | row map (2 "no link", 3-4 "target", 5-7 "validation", 8 and 12 "anchor", 9-10 "fields", 11 "navigation") | 1 (canary) no link; 2 every id linked; 3-5 `isInvoiceId` (no trim, any non-empty, no upper case); 6-7 the target (the list, the first row's id); 8 key name; 9-10 the link inside or before the fields; 11 the copy; 12 a hand-made anchor out of the tab order; 13 the detail screen's own copy of the check | **Invented, a tenth task running** |
| 5 | "None observed" | 05 §2 records none | **Correct** |

## 2 · Resolution

No finding needs a production, test or harness change.

## 3 · Totals

13 rows: 1 canary, **12 / 12 killable killed own**, no survivors, 0 broken, **0 disagreements**. Per-case **16 / 17**.
Named 17 / 17; T98 63 / 63; whole **3513 / 3513**, 87 files; `tsc` 0; `oxlint` 0.
