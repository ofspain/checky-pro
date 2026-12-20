<!-- MODEL: Claude Opus 5.5 — Phase 13 (PR Preparation). -->

# frontend · T120 · Phase 13 — PR Preparation

| | |
|---|---|
| **Consumes** | `12-specification-verification.md` — **PASS** |
| **Status** | **CLOSED — PASS** |

## Commit title

```
frontend(T120): the confirmation count shows with no "required" number (R39)
```

## Commit message

```
Tests only. Finality is the chain's finalized marker, so the count is a
bare number on Ethereum and Tron: no "of N", no threshold word, no second
number in the entry, no threshold copy in the catalogue, and no threshold
field in the contract.
```

## Files

- `features/invoices/confirmationCountShownAgainstRequired.test.tsx`: new, 11 cases.
- No production change.

## Verification

| Check | Result |
|---|---|
| `tsc` | 0 |
| `oxlint` | 0 |
| Whole suite | **3770/3770** |
| Harness | 9/9 killed, two passes |
| Per-case | **11/11** |
