<!-- MODEL: Claude Opus 5.5 — Phase 7 (Self-review and mutation). -->

# frontend · T121 · Phase 7 — Self-review and mutation

## 1 · Run

The harness is `07-mutation-harness.py`, the 83rd copy of the machinery (byte-identical to T120's). `REVERT_PATHS` is
back to `frontend/src` alone. The baseline is 3789/3789.

| Pass | Result |
|---|---|
| 1 (`07-harness-run-pass1.txt`) | canary killed; **11/11 killed**; no survivors, none broken, no disagreements |
| by hand | the `tasks.md` record: **killed**, restored with `git checkout` |

## 2 · Per-case audit (canary excluded)

**18/19 from the harness, and 19/19 with the record.**

| Cases | Killed by |
|---|---|
| Reader | row 7, plus its own row (8: absent; 9: the wrong types) |
| Flagged states | rows 3-6 (inverted, after the fields, twice, as a field) |
| Unflagged states and the look-alike | rows 2 and 3 |
| AC4 | rows 3, 5, 6, 11 and 12 |
| Two payments | rows 2, 3, 5, 6 and 10 (the first payment's flag applied to all) |

**Stated plainly:** rows 11 and 12 are killed by AC4's **verbatim** copy assertion, which comes first. The
address-shape and fraud-word scans after it are **backstops that no row reaches**: any change to the copy fails the
verbatim check first. They stay, because the copy is frozen. The real measurement is the verbatim pin, and it is killed.

## 3 · Self-review

- Only the flag decides (D3): the look-alike case and row 2.
- The warning is read first (row 4) and is a line, not a field (row 6).
- No earlier pin changed (05).
