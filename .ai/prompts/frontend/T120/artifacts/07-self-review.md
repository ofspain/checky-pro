<!-- MODEL: Claude Opus 5.5 — Phase 7 (Self-review and mutation). -->

# frontend · T120 · Phase 7 — Self-review and mutation

## 1 · Runs

The harness is `07-mutation-harness.py`, the 82nd copy of the machinery (byte-identical to T119's). `REVERT_PATHS`
adds `contracts/api/payments.yaml`, because rows 9-10 mutate it. The baseline is 3770/3770.

| Pass | Result |
|---|---|
| 1 (`07-harness-run-pass1.txt`) | canary killed; **9/9 killed**; no survivors, none broken. **The per-case audit found two defects the kill count hid** (§2) |
| 2 (`07-harness-run-pass2.txt`), the full rerun after the test fix | canary killed; **9/9 killed**; no survivors, none broken, no disagreements |
| by hand | the `tasks.md` record: **killed**, restored with `git checkout` |

## 2 · What pass 1 hid (fixed in the "Phase 7 test fix" commit)

Row 6 changes the label to "Confirmations required". It killed **one** case, and that one for the wrong reason.

- **AC2 could not see the word.** `textContent` runs the label into the count ("Confirmations required1"), so
  `\brequired\b` had no word boundary to match at. **AC2 was vacuous against any threshold word in a label.** The
  entry's text nodes are now joined apart.
- **AC3 died on its own sentinel.** Its REACHED check read `confirmationsLabel: 'Confirmations'` verbatim, so any
  change to the label failed it before the threshold scan ran. The sentinel is now the key alone.

After the fix, row 6 kills **5**: the four AC2 cases and AC3, each on its threshold assertion. Verified by hand.

## 3 · Per-case audit (pass 2, canary excluded)

**10/11 from the harness, and 11/11 with the record.**

AC1 and AC2 share leaf names, so the audit attributes their kills together. Taken apart:
- **AC1** (value) is killed by rows 2, 3 and 5, and the Tron case also by row 4.
- **AC2** (entry words) is killed by rows 2, 3, 5 and 6, and the Tron case also by row 4.

| Case | Killed by |
|---|---|
| AC3 | rows 6, 7, 8 |
| AC4 | rows 9, 10 |

## 4 · Self-review

- No production change.
- The Tron case is the only one row 4 reaches, so it is not redundant.
- The pagination template, a real "N of M", is excluded by scope (confirmation entries only), not by an exemption.
