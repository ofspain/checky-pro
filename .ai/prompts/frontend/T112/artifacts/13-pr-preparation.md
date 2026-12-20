<!-- MODEL: Claude Opus 5.5 — Phase 13 (PR Preparation). -->

# frontend · T112 · Phase 13 — PR Preparation

| | |
|---|---|
| **Consumes** | `12-specification-verification.md` — **PASS** |
| **Status** | **CLOSED — PASS** |

## Commit title

```
frontend(T112): no receipt before attestation, even for a body that claims one (R33, L8)
```

## Commit message

```
Tests only. For every state before ATTESTED, and a hold before
attestation, the invoice detail sends no receipt request, links no receipt
and shows no receipt id, at arrival and across a live refresh, even when a
contract-violating body carries a receiptUuid. The guard the receipt view
(T114) must pass.
```

## Files

- `features/invoices/receiptNotShownBeforeAttested.test.tsx`: new, 12 cases.
- No production change.

## Verification

| Check | Result |
|---|---|
| `tsc` | 0 |
| `oxlint` | 0 |
| Whole suite | **3678/3678** |
| Harness | 8 rows, 7/7 killed |
| Per-case | **12/12** |
