<!-- MODEL: Claude Opus 5.5 — Phase 12 (Specification Verification). -->

# frontend · T114 · Phase 12 — Specification Verification

## 1 · Kimi's Phase 11, checked

The verdict, **approve**, is agreed.
- The split is right, including AC3's 7, which corrects its Phase 8 count of 4.
- Minors 2 and 3 are right.
- Minor 1 is right.
- **It does not repeat the record-case claim** for the first time in ten tasks.

## 2 · Against the specification

| Requirement | Evidence | Verdict |
|---|---|---|
| **R34**: at ATTESTED, show the signed receipt and its verifiable fields | `/app/receipts/:id` shows all fifteen signed fields of the live receipt in the signed order, verbatim, with the signed timestamps exact in `dateTime` (rows 4-8). An ATTESTED entry links to it (row 3) | **met** |
| R34: a hold after attestation shown alongside | T115 | **not this task** |
| **R37**: amounts as decimal strings, no `Number` | the amount is scaled by `scaleBaseUnits` and also shown as the signed base-unit string (rows 6, 7); `AMOUNT_MODULES` scans the screen | **met** |
| **R33** (T112) | the link is ATTESTED-only. T112's 12 cases are unchanged, and T112 kills the alternative (row 2) | **held** |
| **`payments.yaml:106-108`**: another merchant's receipt is the 404 of an unknown one | both live 404s read the same, all of the text (row 9) | **met** |
| **L8** | the screen shows the server's receipt and infers nothing. The reader refuses any partial body (rows 12-36) | **met** |
| **L14**: the route set | `receipts/:id` is unchanged, now a constant, with its element attached behind the session gate and the MERCHANT gate (row 18; the censuses) | **met** |
| **`tasks.md:215`**, `receiptShowsVerifiableFieldsAtAttested` | the named suite passes 35/35, and the record is asserted | **met** |

## 3 · Verdict

**PASS.**

**Carried:**
- **Owner:** OQ-T114-1 (a), OQ-T114-2 (a), OQ-T111-1, OQ-T110-1, OQ-T110-2, OQ-T106-1, OQ-T105-1, OQ-T104-1, OQ-T104-2
  and OQ-T98-7.
- **Backend:** FU-T105-1.
- **Local stack:** anvil has lost MockUSDC's code (00 §3).
