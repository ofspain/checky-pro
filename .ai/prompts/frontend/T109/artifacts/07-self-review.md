<!-- MODEL: Claude Opus 5.5 — Phase 7 (Self-review and mutation). -->

# frontend · T109 · Phase 7 — Self-review and mutation

## 1 · Run

The harness is `07-mutation-harness.py`, the 73rd copy of the machinery (byte-identical to T108's). Its baseline is
3643/3643.

| Pass | Rows | Result |
|---|---|---|
| 1 (`07-harness-run-pass1.txt`) | 5 | canary killed; **4/4 own killed**; no survivors, none broken, no disagreements |
| by hand | the `tasks.md` record | **killed**: an edit to `Verifies` failed the case; restored with `git checkout` |

## 2 · Per-case audit (canary excluded)

**3/4 from the harness, 4/4 with the record.**

| Case | Killing rows |
|---|---|
| the text | 2 (the payment's word), 3 (the invoice's word) |
| the attributes | 4 (an accessible name from the catalogue), 5 (a hidden `title` from no catalogue word at all) |
| the allowlist | 2, 3 and 4 |

Row 5 is the reason the attribute scan is not catalogue-only. A `title` written in the component passes the
allowlist, and only the attribute scan stops it.

## 3 · Self-review

- No production change (D3).
- The five existing surface cases (00 §1) are cited, not restated.
