<!-- MODEL: Claude Opus 5.5 — Phase 13 (PR Preparation). -->

# frontend · T109 · Phase 13 — PR Preparation

| | |
|---|---|
| **Consumes** | `12-specification-verification.md` — **PASS** |
| **Status** | **CLOSED — PASS** |

## Commit title

```
frontend(T109): a held invoice and payment are never called pending, in any word or attribute (R32, L8)
```

## Commit message

```
Tests only. The live held invoice's detail screen says "On hold" for the
invoice and its payment and "pending" nowhere, in text or any attribute;
among the invoice and payment words only "Finalized, receipt pending"
says pending, so a new one fails.
```

## Files

`features/invoices/heldNeverLabelledPending.test.tsx` (new, 4). No production change.

## Verification

- `tsc` 0, `oxlint` 0.
- Whole suite: **3643/3643**.
- Harness: 5 rows, 4/4 killed.
- Per-case: **4/4**.
