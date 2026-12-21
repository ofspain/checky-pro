<!-- MODEL: Claude Opus 5.5 — Phase 9 (Review Resolution). -->

# frontend · T121 · Phase 9 — Review Resolution

Kimi's Phase 8 review (95b0546c) recommends accepting. Checked against the source:

| Kimi says | Measured | Verdict |
|---|---|---|
| Named 19/19; whole 3789/3789 over 103 files; `tsc` 0; `oxlint` 0; harness 11/11 | the same at 402b3cd9 | **right** |
| "all invoice suites 201/201" | 201 is the fifteen payment suites, T105-T121 (182 + 19). The invoices folder is 514 | **mislabelled**, a tenth time |
| Manifest 4, 4, 7, 1, 2, 1 | 06 | **right** |
| 5.5: the verbatim pin fails first | as 07 §2 states | **right** |
| 5.8: the discrepancy suites inherit kills | **measured, right.** Rows 2 (always shown) and 3 (inverted) also fail `overpaymentDiscrepancyShown`, `underpaymentDiscrepancyShown` and `paymentForwardPathRendersInOrder`, 2 cases each (`07-harness-run-pass1.txt:15, 26`). An unflagged entry that grows a warning breaks their exact entry pins. 07 §2 did not mention it; this is recorded here | **right**, and adds to 07 |
| No deviations; accept | — | **agreed** |

**No change.**
