<!-- MODEL: Claude Opus 5.5 — Phase 7 (Self-review and mutation). -->

# frontend · T116 · Phase 7 — Self-review and mutation

## 1 · Run

The harness is `07-mutation-harness.py`, the 80th copy of the machinery (byte-identical to T115's). Its baseline is
3742/3742.

| Pass | Rows | Result |
|---|---|---|
| 1 (`07-harness-run-pass1.txt`) | 10 | canary killed; **8/9 own killed**. **Row 8 was BROKEN**: deleting `'/api'` from `NETWORK_ONLY_PATH_PREFIXES` made a file fail to load, so 2 tests never ran and the row measured nothing. It is retired. The predicate is `!isCacheableRequest`, not that list, so pass 2 mutates the cacheable set instead |
| 2 (`07-harness-run-pass2.txt`, via `07-mutation-harness-pass2-only.py`) | 3 new | **3/3 own killed**: a receipt cacheable, a payments list cacheable, and T11's receipt row renamed |
| by hand | the `tasks.md` record | **killed**: restored with `git checkout` |

**Total: 11/11, with the BROKEN row retired.**

## 2 · Per-case audit (canary excluded)

**7/8 from the harness, and 8/8 with the record.**

Pass 1 left three cases unreached; pass 2 targeted each:
- the two NetworkOnly classifications (rows 11 and 12);
- the T11 citation (row 13).

**The runtime cases are each killed by rows 2-5** (storage, the Cache API and IndexedDB on load). The held case is also
killed by row 6, and the link case by row 7.

The scan case is killed by:
- rows 9 and 10: a storage call on a path the runtime never takes, and one in another module. **Only the scan can see
  those**;
- rows 2, 3, 5, 6 and 7.

## 3 · Self-review

- No production change.
- The spies are installed before render, and the stubs are asserted in place.
- The scan reads `ReceiptScreen.tsx`'s real code, and its pattern catches a synthetic violation (Phase 4, 2.5 amended),
  so it cannot pass over nothing.
