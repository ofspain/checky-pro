<!-- MODEL: Claude Opus 5.5 — Phase 13 (PR Preparation). -->

# frontend · T108 · Phase 13 — PR Preparation

| | |
|---|---|
| **Consumes** | `12-specification-verification.md` — **PASS** |
| **Status** | **CLOSED — PASS** |

## Commit title

```
frontend(T108): a held payment reads On hold whatever it had reached (R32, L8)
```

## Commit message

```
Tests only. On the live FINALIZED -> HELD body (a blocked sender) and built
bodies held after SEEN, CONFIRMING, ATTESTED and a reorg, the entry reads
"On hold" with no step list, no step name, no "receipt pending" and no
receipt link; a reorged one keeps its moved-back line.
```

## Files

`features/invoices/heldFromAnyStateShown.test.tsx` (new, 11). No production change.

## Verification

- `tsc` 0; `oxlint` 0.
- Whole suite: **3639/3639**.
- Harness: 7 rows, 6/6 killed.
- Per-case coverage: **11/11**.

## Carried

- Owner: OQ-T106-1, OQ-T105-1, OQ-T104-1, OQ-T104-2, OQ-T98-7.
- Backend: FU-T105-1.
