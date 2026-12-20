<!-- MODEL: Claude Opus 5.5 — Phase 7 (Self-review and mutation). -->

# frontend · T115 · Phase 7 — Self-review and mutation

## 1 · Run

The harness is `07-mutation-harness.py`, the 79th copy of the machinery (byte-identical to T114's). Its baseline is
3734/3734.

| Pass | Rows | Result |
|---|---|---|
| 1 (`07-harness-run-pass1.txt`) | 12 | canary killed; **11/11 own killed**; no survivors, none broken, no disagreements |
| 2 (`07-harness-run-pass2.txt`, via `07-mutation-harness-pass2-only.py`: the canary plus the new rows) | 3 | **3/3 own killed** |
| by hand | the `tasks.md` record | **killed**: restored with `git checkout` |

**Total: 14/14.**

## 2 · Per-case audit (canary excluded)

**16/17 from the harness, and 17/17 with the record.**

Pass 1 left three cases unreached, and pass 2 targeted each:
- **"Attested"** for an attested receipt: row 13 words ATTESTED as held.
- **No payments read for a receipt not found** (row 14) or **for a malformed id** (row 15): each row sends the payments
  read anyway.

## 3 · Self-review

- The hold sits beside the receipt, in the live region; the fifteen signed fields are untouched (Phase 4, 2.4 amended).
  The cases assert both together.
- **A status that cannot be known reads as unknown, never "Attested"** (rows 4, 5, 9 and 12), which is L8.
- The held entry links its own receipt (row 2), and no hold without a receipt links anything (row 3). T112 is unchanged.
- **T108's pin was narrowed, not loosened** (05). Row 3 is killed by T108's narrowed case among others.
- No reason word appears (row 10).
- FU-T115-1 stands: these bodies are built, because the server never enters this state.
